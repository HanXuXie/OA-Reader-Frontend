// OAP-app/hooks/use-filter.ts
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { fetchArticlesCount, fetchArticlesPage, fetchArticlesPageById, fetchTodayArticles } from '@/services/articles';
import { getItem, setItem } from '@/storage/universal-storage';
import {
  buildArticlesFromDateCache,
  countArticlesFromDateCache,
  getArticleDateKey,
  mergeArticlesIntoDateCache,
  sortArticlesByDateDesc,
} from '@/utils/article-filter-cache';
import {
  buildCalendarCells,
  buildDateRangeKeys,
  getMissingDateSpans,
  getMonthKey,
  getOldestDateKey,
  getTodayDateKey,
  MAX_RECENT_UNITS,
  normalizeUnit,
  resolveDateRange,
  shiftDateKey,
  sortUnitsByPinyin,
  STATIC_UNITS,
  UNIT_COLLAPSE_COUNT,
} from '@/utils/filter-helpers';

import type { Article } from '@/types/article';

export type FilterTab = 'date' | 'unit';

const RECENT_UNITS_CACHE_KEY = 'articles:recent_units';
const TOTAL_COUNT_CACHE_KEY = 'articles:total_count';

export function useFilter(articles: Article[], isLoading: boolean, token?: string | null) {
  // ─── Sheet 控制 ───
  const [filterVisible, setFilterVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('date');

  // ─── 发布单位 ───
  const [selectedUnit, setSelectedUnit] = useState<string | null>(null);
  const [recentUnits, setRecentUnits] = useState<string[]>([]);
  const [unitExpanded, setUnitExpanded] = useState(false);

  // ─── 日期 ───
  const defaultDateRef = useRef(getTodayDateKey());
  const [selectedDate, setSelectedDate] = useState<string | null>(() => defaultDateRef.current);
  const [selectedDateEnd, setSelectedDateEnd] = useState<string | null>(null);

  // ─── 筛选数据缓存 ───
  const [filterSourceArticles, setFilterSourceArticles] = useState<Article[]>([]);
  const [filterRemoteArticles, setFilterRemoteArticles] = useState<Article[] | null>(null);
  const [filterResultLoading, setFilterResultLoading] = useState(false);
  const filterRequestIdRef = useRef(0);
  const filterDateCacheRef = useRef<Map<string, Article[]>>(new Map());
  const filterDateCompleteRef = useRef<Set<string>>(new Set());
  const [filterDateCacheVersion, setFilterDateCacheVersion] = useState(0);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const totalCountRef = useRef<number | null>(null);
  const totalCountLoadingRef = useRef(false);
  const totalCountRequestRef = useRef(0);
  const [filterLoading, setFilterLoading] = useState(false);
  const [filterLoadComplete, setFilterLoadComplete] = useState(false);
  const filterLoadCompleteRef = useRef(false);
  const filterLoadingRef = useRef(false);
  const filterBootstrappedRef = useRef(false);
  const filterAbortRef = useRef(false);
  const filterArticleMapRef = useRef<Map<number, Article>>(new Map());
  const filterCursorSeenRef = useRef<Set<string>>(new Set());
  const filterPaginationRef = useRef({
    nextBeforeDate: null as string | null,
    nextBeforeId: null as number | null,
    hasMore: false,
  });

  // ─── 日历状态 ───
  const calendarRangeEnd = defaultDateRef.current;
  const calendarRangeStart = useMemo(
    () => shiftDateKey(calendarRangeEnd, -365),
    [calendarRangeEnd]
  );
  const minMonthKey = getMonthKey(calendarRangeStart);
  const maxMonthKey = getMonthKey(calendarRangeEnd);
  const [calendarMonth, setCalendarMonth] = useState(() => maxMonthKey);
  const calendarTouchedRef = useRef(false);

  // ─── 派生：单位列表 ───
  const sortedUnits = useMemo(() => sortUnitsByPinyin(STATIC_UNITS), []);
  const unitsWithoutSelected = useMemo(
    () => (selectedUnit ? sortedUnits.filter((u) => u !== selectedUnit) : sortedUnits),
    [selectedUnit, sortedUnits]
  );
  const visibleUnits = useMemo(() => {
    if (unitExpanded) return unitsWithoutSelected;
    return unitsWithoutSelected.slice(0, UNIT_COLLAPSE_COUNT);
  }, [unitExpanded, unitsWithoutSelected]);
  const canToggleUnits = sortedUnits.length > UNIT_COLLAPSE_COUNT;

  // ─── 派生：日期范围 ───
  const selectedRange = useMemo(
    () => resolveDateRange(selectedDate, selectedDateEnd),
    [selectedDate, selectedDateEnd]
  );
  const isDefaultRange =
    selectedRange !== null &&
    selectedRange.start === defaultDateRef.current &&
    selectedRange.end === defaultDateRef.current;
  const enableFilterPrefetch = false;

  const filterActive =
    selectedUnit !== null ||
    (selectedRange !== null &&
      (selectedRange.start !== defaultDateRef.current ||
        selectedRange.end !== defaultDateRef.current));

  // ─── 派生：筛选结果 ───
  const filterBaseArticles = useMemo(
    () => (filterSourceArticles.length > 0 ? filterSourceArticles : articles),
    [articles, filterSourceArticles]
  );

  const filteredArticles = useMemo(() => {
    if (filterActive && filterRemoteArticles !== null) {
      return filterRemoteArticles;
    }
    const source = filterActive ? filterBaseArticles : articles;
    const activeRange = selectedRange;
    return source.filter((article) => {
      if (selectedUnit) {
        const normalized = normalizeUnit(article.unit);
        if (normalized !== selectedUnit) return false;
      }
      if (activeRange) {
        const dateKey = getArticleDateKey(article);
        if (!dateKey) return false;
        if (dateKey < activeRange.start || dateKey > activeRange.end) return false;
      }
      return true;
    });
  }, [articles, filterActive, filterBaseArticles, filterRemoteArticles, selectedRange, selectedUnit]);

  const selectedRangeKeys = useMemo(() => {
    if (!selectedRange) return [] as string[];
    return buildDateRangeKeys(selectedRange.start, selectedRange.end);
  }, [selectedRange]);

  const isSelectedRangeCached = useMemo(() => {
    if (!selectedRange || selectedRangeKeys.length === 0) return false;
    const completed = filterDateCompleteRef.current;
    return selectedRangeKeys.every((key) => completed.has(key));
  }, [selectedRange, selectedRangeKeys, filterDateCacheVersion]);

  const cachedRangeCount = useMemo(() => {
    if (!selectedRange || !isSelectedRangeCached) return null;
    return countArticlesFromDateCache(selectedRangeKeys, selectedUnit, filterDateCacheRef.current);
  }, [isSelectedRangeCached, selectedRange, selectedRangeKeys, selectedUnit, filterDateCacheVersion]);

  const filterCountText = useMemo(() => {
    if (cachedRangeCount !== null) return `当前 ${cachedRangeCount}/${totalCount ?? '--'}`;
    if (filterRemoteArticles !== null) return `当前 ${filterRemoteArticles.length}/${totalCount ?? '--'}`;
    if (selectedRange && !isSelectedRangeCached) return `当前 --/${totalCount ?? '--'}`;
    return `当前 ${filteredArticles.length}/${totalCount ?? '--'}`;
  }, [cachedRangeCount, filterRemoteArticles, filteredArticles.length, isSelectedRangeCached, selectedRange, totalCount]);

  // ─── 日历 cells ───
  const calendarCells = useMemo(
    () => buildCalendarCells(calendarMonth, calendarRangeStart, calendarRangeEnd),
    [calendarMonth, calendarRangeEnd, calendarRangeStart]
  );
  const canGoPrevMonth = calendarMonth > minMonthKey;
  const canGoNextMonth = calendarMonth < maxMonthKey;

  // ─── Callbacks ───

  const loadTotalCount = useCallback(async (force = false) => {
    if (totalCountLoadingRef.current) return;
    if (!force && totalCountRef.current !== null) return;
    totalCountLoadingRef.current = true;
    const requestId = totalCountRequestRef.current + 1;
    totalCountRequestRef.current = requestId;
    try {
      const count = await fetchArticlesCount(token);
      if (totalCountRequestRef.current === requestId && typeof count === 'number') {
        setTotalCount(count);
        void setItem(TOTAL_COUNT_CACHE_KEY, String(count));
      }
    } catch { /* 获取失败保留上一次总数 */ } finally {
      if (totalCountRequestRef.current === requestId) totalCountLoadingRef.current = false;
    }
  }, [token]);

  const handleUnitSelect = useCallback((unit: string | null) => {
    setSelectedUnit(unit);
    if (!unit) return;
    setRecentUnits((prev) => {
      const next = [unit, ...prev.filter((item) => item !== unit)];
      return next.slice(0, MAX_RECENT_UNITS);
    });
  }, []);

  const mergeFilterArticles = useCallback((list: Article[]) => {
    if (list.length === 0) return;
    const map = filterArticleMapRef.current;
    let changed = false;
    list.forEach((article) => {
      if (!article?.id) return;
      if (!map.has(article.id)) { map.set(article.id, article); changed = true; }
    });
    if (changed) setFilterSourceArticles(sortArticlesByDateDesc(Array.from(map.values())));
  }, []);

  const loadAllFilterArticles = useCallback(async (bootstrap = false) => {
    if (filterLoadingRef.current || (!bootstrap && filterLoadCompleteRef.current)) return;
    filterLoadingRef.current = true;
    setFilterLoading(true);
    filterAbortRef.current = false;
    if (bootstrap) {
      setFilterLoadComplete(false);
      filterLoadCompleteRef.current = false;
      filterCursorSeenRef.current.clear();
      const previousMap = new Map(filterArticleMapRef.current);
      try {
        const response = await fetchTodayArticles(token);
        if (!filterAbortRef.current) {
          filterArticleMapRef.current.clear();
          setFilterSourceArticles([]);
          mergeFilterArticles(response.articles);
          filterPaginationRef.current = {
            nextBeforeDate: null,
            nextBeforeId: Number.MAX_SAFE_INTEGER,
            hasMore: true,
          };
        }
      } catch {
        filterArticleMapRef.current = previousMap;
        setFilterSourceArticles(sortArticlesByDateDesc(Array.from(previousMap.values())));
        if (previousMap.size === 0) {
          mergeFilterArticles(articles);
        }
        filterPaginationRef.current = {
          nextBeforeDate: null,
          nextBeforeId: Number.MAX_SAFE_INTEGER,
          hasMore: true,
        };
      }
    }

    const pagination = filterPaginationRef.current;
    const pageLimit = 50;
    const maxPages = 200;
    let pageCount = 0;
    let beforeId = pagination.nextBeforeId ?? Number.MAX_SAFE_INTEGER;
    let hasMoreLocal = pagination.hasMore;

    while (!filterAbortRef.current && hasMoreLocal && beforeId && pageCount < maxPages) {
      try {
        const cursorKey = `v1:${beforeId}`;
        if (filterCursorSeenRef.current.has(cursorKey)) {
          hasMoreLocal = false;
          break;
        }
        filterCursorSeenRef.current.add(cursorKey);
        const response = await fetchArticlesPageById(beforeId, token, pageLimit);

        if (response.articles.length === 0) {
          hasMoreLocal = false;
          break;
        }

        mergeFilterArticles(response.articles);
        const oldestId = response.articles.reduce((minId, article) => {
          if (article?.id && article.id < minId) {
            return article.id;
          }
          return minId;
        }, response.articles[0].id);
        let nextId = response.next_before_id ?? oldestId;
        if (!nextId || nextId >= beforeId) {
          nextId = oldestId;
        }
        if (!nextId || nextId >= beforeId) {
          hasMoreLocal = false;
          break;
        }
        beforeId = nextId;
        hasMoreLocal = response.has_more || response.articles.length >= pageLimit;
        filterPaginationRef.current = {
          nextBeforeDate: null,
          nextBeforeId: beforeId,
          hasMore: hasMoreLocal,
        };
        pageCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 0));
      } catch {
        break;
      }
    }

    if (!filterAbortRef.current) {
      const done = !hasMoreLocal || pageCount >= maxPages;
      setFilterLoadComplete(done);
      filterLoadCompleteRef.current = done;
    }
    setFilterLoading(false);
    filterLoadingRef.current = false;
  }, [articles, mergeFilterArticles, token]);

  const loadFilteredArticles = useCallback(async () => {
    const range = resolveDateRange(selectedDate, selectedDateEnd);
    if (!range) { setFilterRemoteArticles(null); return; }
    const rangeKeys = buildDateRangeKeys(range.start, range.end);
    const missingSpans = getMissingDateSpans(rangeKeys, filterDateCompleteRef.current);
    if (missingSpans.length === 0) {
      const cachedList = buildArticlesFromDateCache(rangeKeys, selectedUnit, filterDateCacheRef.current);
      setFilterRemoteArticles(cachedList);
      setFilterResultLoading(false);
      return;
    }
    const requestId = filterRequestIdRef.current + 1;
    filterRequestIdRef.current = requestId;
    setFilterResultLoading(true);
    setFilterRemoteArticles(null);
    const pageLimit = 50;
    const maxPages = 200;
    let cacheTouched = false;
    try {
      for (const span of missingSpans) {
        let beforeDate = span.end;
        let beforeId = Number.MAX_SAFE_INTEGER;
        let hasMoreLocal = true;
        let pageCount = 0;
        let spanFullyCovered = false;
        const cursorSeen = new Set<string>();
        const spanKeys = buildDateRangeKeys(span.start, span.end);
        const spanBuckets = new Map<string, Map<number, Article>>();
        while (hasMoreLocal && pageCount < maxPages) {
          const cursorKey = `${beforeDate}:${beforeId}`;
          if (cursorSeen.has(cursorKey)) break;
          cursorSeen.add(cursorKey);
          const response = await fetchArticlesPage(beforeDate, beforeId, token, pageLimit);
          if (filterRequestIdRef.current !== requestId) return;
          if (response.articles.length === 0) { spanFullyCovered = !response.has_more; break; }
          response.articles.forEach((article) => {
            const dateKey = getArticleDateKey(article);
            if (!dateKey || dateKey < span.start || dateKey > span.end) return;
            if (!article?.id) return;
            const bucket = spanBuckets.get(dateKey) ?? new Map<number, Article>();
            bucket.set(article.id, article);
            spanBuckets.set(dateKey, bucket);
          });
          const nextDate = response.next_before_date;
          const nextId = response.next_before_id;
          if (!nextDate || !nextId) { spanFullyCovered = true; break; }
          if (nextDate < span.start) { spanFullyCovered = true; break; }
          if (nextDate === beforeDate && nextId === beforeId) break;
          beforeDate = nextDate;
          beforeId = nextId;
          hasMoreLocal = response.has_more;
          if (!hasMoreLocal) { spanFullyCovered = true; break; }
          pageCount += 1;
          await new Promise((resolve) => setTimeout(resolve, 0));
        }
        if (filterRequestIdRef.current !== requestId) return;
        const oldestFetchedDate = getOldestDateKey(spanBuckets);
        if (spanFullyCovered && oldestFetchedDate && oldestFetchedDate > span.start) spanFullyCovered = false;
        const cacheMap = filterDateCacheRef.current;
        if (spanFullyCovered) {
          spanKeys.forEach((dateKey) => {
            const bucket = spanBuckets.get(dateKey);
            const list = bucket ? Array.from(bucket.values()) : [];
            cacheMap.set(dateKey, sortArticlesByDateDesc(list));
            filterDateCompleteRef.current.add(dateKey);
          });
        } else {
          spanBuckets.forEach((bucket, dateKey) => {
            const list = Array.from(bucket.values());
            cacheMap.set(dateKey, sortArticlesByDateDesc(list));
            filterDateCompleteRef.current.add(dateKey);
          });
        }
        cacheTouched = true;
      }
    } catch { /* 保持已有数据 */ } finally {
      if (filterRequestIdRef.current === requestId) {
        if (cacheTouched) setFilterDateCacheVersion((prev) => prev + 1);
        const nextList = buildArticlesFromDateCache(rangeKeys, selectedUnit, filterDateCacheRef.current);
        setFilterRemoteArticles(nextList);
        setFilterResultLoading(false);
      }
    }
  }, [selectedDate, selectedDateEnd, selectedUnit, token]);

  const handleDateSelect = useCallback(
    (dateKey: string) => {
      calendarTouchedRef.current = true;
      if (!selectedDate || (selectedDate && selectedDateEnd)) {
        setSelectedDate(dateKey);
        setSelectedDateEnd(null);
        return;
      }
      if (!selectedDateEnd) {
        if (dateKey < selectedDate) {
          setSelectedDateEnd(selectedDate);
          setSelectedDate(dateKey);
          return;
        }
        setSelectedDateEnd(dateKey);
      }
    },
    [selectedDate, selectedDateEnd]
  );

  const openFilter = useCallback(() => setFilterVisible(true), []);
  const closeFilter = useCallback(() => setFilterVisible(false), []);
  const resetDate = useCallback(() => {
    setSelectedDate(defaultDateRef.current);
    setSelectedDateEnd(null);
  }, []);

  const clearAll = useCallback(() => {
    setSelectedUnit(null);
    setSelectedDate(defaultDateRef.current);
    setSelectedDateEnd(null);
    setFilterRemoteArticles(null);
  }, []);

  const applyFilterAndClose = useCallback(() => {
    setFilterVisible(false);
    if (!filterActive) {
      setFilterRemoteArticles(null);
      return;
    }
    void loadFilteredArticles();
  }, [filterActive, loadFilteredArticles]);

  // ─── Effects ───

  useEffect(() => {
    const focusDate = selectedDateEnd ?? selectedDate;
    if (focusDate) {
      calendarTouchedRef.current = true;
      setCalendarMonth(getMonthKey(focusDate));
      return;
    }
    if (!calendarTouchedRef.current) {
      setCalendarMonth(maxMonthKey);
    }
  }, [maxMonthKey, selectedDate, selectedDateEnd]);

  useEffect(() => {
    filterRequestIdRef.current += 1;
    setFilterRemoteArticles(null);
    setFilterResultLoading(false);
  }, [selectedDate, selectedDateEnd, selectedUnit]);

  useEffect(() => { totalCountRef.current = totalCount; }, [totalCount]);

  useEffect(() => {
    let mounted = true;
    getItem(RECENT_UNITS_CACHE_KEY)
      .then((value) => {
        if (!mounted || !value) return;
        try {
          const parsed = JSON.parse(value);
          if (Array.isArray(parsed)) {
            const cleaned = parsed
              .filter((item): item is string => typeof item === 'string')
              .map((item) => item.trim())
              .filter((item) => item.length > 0);
            const unique = Array.from(new Set(cleaned));
            setRecentUnits(unique.slice(0, MAX_RECENT_UNITS));
          }
        } catch { /* 忽略解析失败 */ }
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (recentUnits.length === 0) return;
    void setItem(RECENT_UNITS_CACHE_KEY, JSON.stringify(recentUnits));
  }, [recentUnits]);

  useEffect(() => {
    let mounted = true;
    getItem(TOTAL_COUNT_CACHE_KEY)
      .then((value) => {
        if (!mounted || value === null) return;
        const parsed = Number.parseInt(value, 10);
        if (!Number.isNaN(parsed)) setTotalCount(parsed);
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (filterVisible && totalCountRef.current === null) void loadTotalCount(true);
  }, [filterVisible, loadTotalCount]);

  useEffect(() => { void loadTotalCount(true); }, [loadTotalCount, token]);

  useEffect(() => { mergeFilterArticles(articles); }, [articles, mergeFilterArticles]);

  useEffect(() => {
    if (isLoading) return;
    const todayKey = defaultDateRef.current;
    if (!todayKey) return;
    const cacheMap = filterDateCacheRef.current;
    mergeArticlesIntoDateCache(cacheMap, articles);
    if (!cacheMap.has(todayKey)) cacheMap.set(todayKey, []);
    filterDateCompleteRef.current.add(todayKey);
    setFilterDateCacheVersion((prev) => prev + 1);
  }, [articles, isLoading]);

  useEffect(() => { filterLoadCompleteRef.current = filterLoadComplete; }, [filterLoadComplete]);

  useEffect(() => {
    if (!filterVisible) {
      filterAbortRef.current = true;
      filterLoadingRef.current = false;
      setFilterLoading(false);
      filterBootstrappedRef.current = false;
      return;
    }
    if (selectedDate === null) setSelectedDate(defaultDateRef.current);
    if (selectedDateEnd === null && selectedDate === null) setSelectedDateEnd(defaultDateRef.current);
    if (!filterBootstrappedRef.current && enableFilterPrefetch) {
      filterBootstrappedRef.current = true;
      void loadAllFilterArticles(true);
    }
  }, [enableFilterPrefetch, filterVisible, loadAllFilterArticles, selectedDate, selectedDateEnd]);

  return {
    // Sheet
    filterVisible,
    activeTab,
    setActiveTab,
    openFilter,
    closeFilter,
    applyFilterAndClose,

    // Unit
    selectedUnit,
    handleUnitSelect,
    recentUnits,
    unitExpanded,
    setUnitExpanded,
    sortedUnits,
    unitsWithoutSelected,
    visibleUnits,
    canToggleUnits,

    // Date
    selectedDate,
    selectedDateEnd,
    setSelectedDate,
    setSelectedDateEnd,
    resetDate,
    handleDateSelect,
    selectedRange,
    isDefaultRange,

    // Calendar
    calendarCells,
    calendarMonth,
    setCalendarMonth,
    canGoPrevMonth,
    canGoNextMonth,

    // Derived
    filterActive,
    hasActiveFilter: filterActive,
    clearAll,
    filterCountText,

    // Data
    filterBaseArticles,
    filteredArticles,
    filterRemoteArticles,
    filterResultLoading,
    filterLoading,
    filterLoadComplete,
    totalCount,

    // Loading
    loadFilteredArticles,
    loadAllFilterArticles,
    enableFilterPrefetch,
  };
}