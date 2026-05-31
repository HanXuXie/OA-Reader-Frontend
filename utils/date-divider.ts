// OAP-app/utils/date-divider.ts
import { getLocalDateKey } from '@/utils/article-filter-cache';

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

function shiftDateKey(dateKey: string, offsetDays: number): string {
  const base = new Date(`${dateKey}T00:00:00Z`);
  base.setDate(base.getDate() + offsetDays);
  return base.toISOString().slice(0, 10);
}

/**
 * 判断两篇文章是否属于不同日期（用于分割线插入判断）。
 */
export function isDifferentDay(
  prevArticle: { published_on?: string; created_at?: string },
  currArticle: { published_on?: string; created_at?: string }
): boolean {
  const prevDate = extractDateKey(prevArticle);
  const currDate = extractDateKey(currArticle);
  return prevDate !== currDate;
}

function extractDateKey(article: { published_on?: string; created_at?: string }): string {
  const raw = article.published_on || article.created_at;
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return getLocalDateKey(d);
}
