import type { ArticleAttachment, NormalizedArticleAttachment } from '@/types/article';

// Keep legacy attachment payload compatibility in one place so cached/old detail
// records can still be rendered even before they are refreshed from the backend.
const ATTACHMENT_NAME_KEYS = [
  'name',
  'filename',
  'title',
  'file_name',
  '名称',
  '鍚嶇О',
] as const;
const ATTACHMENT_URL_KEYS = ['url', 'link', '链接', '閾炬帴'] as const;

function parseAttachmentArray(
  input: ArticleAttachment[] | string | null | undefined
): ArticleAttachment[] | null {
  if (!input) {
    return null;
  }
  if (Array.isArray(input)) {
    return input;
  }
  if (typeof input !== 'string') {
    return null;
  }

  try {
    const parsed = JSON.parse(input);
    return Array.isArray(parsed) ? (parsed as ArticleAttachment[]) : null;
  } catch {
    return null;
  }
}

function readAttachmentValue(
  attachment: ArticleAttachment,
  keys: readonly string[]
) {
  for (const key of keys) {
    const value = attachment[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

export function normalizeArticleAttachments(
  input: ArticleAttachment[] | string | null | undefined
): NormalizedArticleAttachment[] {
  const source = parseAttachmentArray(input);
  if (!source) {
    return [];
  }

  return source
    .map((attachment, index) => {
      if (!attachment || typeof attachment !== 'object') {
        return null;
      }

      const name = readAttachmentValue(attachment, ATTACHMENT_NAME_KEYS);
      const url = readAttachmentValue(attachment, ATTACHMENT_URL_KEYS);
      const resolvedName = name || url || `附件${index + 1}`;

      if (!resolvedName && !url) {
        return null;
      }

      return {
        name: resolvedName,
        url,
      } satisfies NormalizedArticleAttachment;
    })
    .filter((attachment): attachment is NormalizedArticleAttachment => !!attachment);
}
