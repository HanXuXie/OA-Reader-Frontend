// OAP-app/utils/date-divider.ts
import { getArticleDateKey, getLocalDateKey } from '@/utils/article-filter-cache';
import { shiftDateKey } from '@/utils/filter-helpers';

import type { Article } from '@/types/article';

/**
 * 为文章分割线生成人类可读的日期标签。
 * 今天 → "今天", 昨天 → "昨天", 其他 → "5月29日"
 */
export function formatDateLabelForDivider(dateKey: string): string {
  const today = getLocalDateKey();
  const yesterday = shiftDateKey(today, -1);

  if (dateKey === today) return '今天';
  if (dateKey === yesterday) return '昨天';

  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const month = parseInt(monthStr, 10);
  const day = parseInt(dayStr, 10);
  const currentYear = new Date().getFullYear();
  const year = parseInt(yearStr, 10);

  if (year === currentYear) {
    return `${month}月${day}日`;
  }
  return `${year}年${month}月${day}日`;
}

/**
 * 判断两篇文章是否属于不同日期（用于分割线插入判断）。
 */
export function isDifferentDay(
  prevArticle: Article,
  currArticle: Article
): boolean {
  const prevDate = getArticleDateKey(prevArticle) ?? '';
  const currDate = getArticleDateKey(currArticle) ?? '';
  return prevDate !== currDate;
}
