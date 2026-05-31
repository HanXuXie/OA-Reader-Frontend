// OAP-app/utils/filter-helpers.ts
import { getLocalDateKey } from '@/utils/article-filter-cache';

// ─── 常量 ───

export const UNIT_COLLAPSE_COUNT = 18;
export const MAX_RECENT_UNITS = 6;

export const STATIC_UNITS = Array.from(
  new Set([
    '汕头大学',
    '汕头大学党委',
    '党委组织部',
    '党委宣传统战部',
    '机关党委',
    '党政办公室',
    '监察审计处',
    '资源管理处',
    '发展规划处',
    '人事处',
    '财务处',
    '教务处',
    '科研处',
    '基建处',
    '本科生院',
    '书院总院',
    '工会',
    '研究生院',
    '学生处',
    '校团委',
    '招生就业办公室',
    '创新创业研究院',
    '网络与信息中心',
    '创业学院',
    '党委工作部综合办公室',
    '党委工作部',
    '本科生院综合办公室',
    '党委工作部宣传办公室',
    '行政事务部综合办公室',
    '行政事务部发展规划办公室',
    '行政事务部人力资源中心',
    '行政事务部财务管理服务中心',
    '行政事务部国际交流服务中心',
    '行政事务部资源管理服务中心',
    '行政事务部招投标中心',
    '行政事务部',
    '学生培养中心',
    '汕头大学纪委',
    '校友工作办公室',
    '教务管理服务中心',
    '党委宣传部',
    '研究生学院',
    '纪委办公室',
    '党委组织统战部',
    '图书馆',
    '工学院',
    '法学院',
    '理学院',
    '商学院',
    '马克思主义学院',
    '社科部',
    '体育部',
    '文学院',
    '至诚书院',
    '思源书院',
    '知行书院',
    '弘毅书院',
    '淑德书院',
    '修远书院',
    '敬一书院',
    '明德书院',
    '德馨书院',
    '继续教育学院',
    '长江艺术与设计学院',
    '艺术教育中心',
    '长江新闻与传播学院',
    '教师发展中心',
    '英语语言中心',
    '行政事务部校园安全服务中心',
    '校报编辑部',
    '学位评定委员会',
    '华文文学编辑部',
    '学报编辑部',
    '高等教育研究所',
    '招生办公室',
    '汕头大学体育园',
    '中心实验室',
    '教师发展与教育评估中心',
    '发展规划办',
    '港澳台事务办公室',
    '国际交流合作处',
    '学生创业中心',
    '创文工作领导小组',
    '党委教师工作部',
    '党委研究生工作部',
    '党委学生工作部',
    '纪检监察审计处',
    '国际学院',
    '机关第一党总支',
    '机关第二党总支',
    '保卫处',
    '招生就业处',
    '汕头大学汕头校区综合办公室',
    '招投标中心',
    '机关工委',
    '资产经营管理有限公司',
    '公共卫生学院',
    '数学研究所',
    '人民武装部',
    '纪检监察室',
    '审计处',
    '东海岸校区管理委员会',
    '化学化工学院',
    '数学与计算机学院',
    '行川书院',
    '格致书院',
    '山海书院',
    '高退休工作处',
  ])
);

// ─── 单位工具 ───

export function normalizeUnit(unit?: string): string | null {
  const trimmed = unit?.trim();
  return trimmed ? trimmed : null;
}

export function sortUnitsByPinyin(list: string[]): string[] {
  try {
    const collator = new Intl.Collator('zh-Hans-u-co-pinyin', { sensitivity: 'base' });
    return list.slice().sort((a, b) => collator.compare(a, b));
  } catch {
    return list.slice().sort((a, b) => a.localeCompare(b, 'zh-CN'));
  }
}

// ─── 日期工具 ───

export function getTodayDateKey(): string {
  return getLocalDateKey();
}

export function shiftDateKey(dateKey: string, offsetDays: number): string {
  const base = new Date(`${dateKey}T00:00:00Z`);
  base.setDate(base.getDate() + offsetDays);
  return base.toISOString().slice(0, 10);
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function shiftMonth(monthKey: string, offset: number): string {
  const [yearText, monthText] = monthKey.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  if (!year || !month) return monthKey;
  const next = new Date(year, month - 1 + offset, 1);
  const nextYear = next.getFullYear();
  const nextMonth = `${next.getMonth() + 1}`.padStart(2, '0');
  return `${nextYear}-${nextMonth}`;
}

export function resolveDateRange(start: string | null, end: string | null): { start: string; end: string } | null {
  if (!start && !end) return null;
  const startKey = start ?? end!;
  const endKey = end ?? startKey;
  if (startKey <= endKey) return { start: startKey, end: endKey };
  return { start: endKey, end: startKey };
}

export function buildDateRangeKeys(start: string, end: string): string[] {
  if (!start || !end || start > end) return [];
  const keys: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    keys.push(cursor);
    cursor = shiftDateKey(cursor, 1);
    if (keys.length > 370) break;
  }
  return keys;
}

export function getMissingDateSpans(
  rangeKeys: string[],
  completed: Set<string>
): Array<{ start: string; end: string }> {
  const spans: Array<{ start: string; end: string }> = [];
  let spanStart: string | null = null;
  let spanEnd: string | null = null;
  rangeKeys.forEach((dateKey) => {
    if (!completed.has(dateKey)) {
      if (!spanStart) spanStart = dateKey;
      spanEnd = dateKey;
      return;
    }
    if (spanStart && spanEnd) {
      spans.push({ start: spanStart, end: spanEnd });
      spanStart = null;
      spanEnd = null;
    }
  });
  if (spanStart && spanEnd) {
    spans.push({ start: spanStart, end: spanEnd });
  }
  return spans;
}

export function getOldestDateKey(spanBuckets: Map<string, Map<number, import('@/types/article').Article>>): string | null {
  let oldest: string | null = null;
  spanBuckets.forEach((_bucket, dateKey) => {
    if (!oldest || dateKey < oldest) oldest = dateKey;
  });
  return oldest;
}

// ─── 日历工具 ───

export type CalendarCell = {
  day: number;
  dateKey: string;
  enabled: boolean;
};

export function buildCalendarCells(monthKey: string, rangeStart: string, rangeEnd: string): Array<CalendarCell | null> {
  const [yearText, monthText] = monthKey.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  if (!year || !month) return [];
  const firstDay = new Date(year, month - 1, 1);
  const startWeekday = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: Array<CalendarCell | null> = [];
  for (let i = 0; i < startWeekday; i += 1) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dateKey = `${year}-${`${month}`.padStart(2, '0')}-${`${day}`.padStart(2, '0')}`;
    const enabled = dateKey >= rangeStart && dateKey <= rangeEnd;
    cells.push({ day, dateKey, enabled });
  }
  return cells;
}

export function formatMonthLabel(monthKey: string): string {
  const [yearText, monthText] = monthKey.split('-');
  const year = Number(yearText);
  const month = Number(monthText);
  if (!year || !month) return monthKey;
  return `${year}年${month}月`;
}

export function formatDateOption(dateKey: string): string {
  return dateKey.replace(/-/g, '/');
}

export function formatDateRangeOption(range: { start: string; end: string }): string {
  if (range.start === range.end) return formatDateOption(range.start);
  return `${formatDateOption(range.start)} - ${formatDateOption(range.end)}`;
}
