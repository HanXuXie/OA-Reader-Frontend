import test from 'node:test';
import assert from 'node:assert/strict';

import { normalizeArticleAttachments } from './article-attachments.ts';

test('normalizeArticleAttachments keeps standard name/url schema', () => {
  const attachments = normalizeArticleAttachments([
    {
      name: '通知.pdf',
      url: 'https://example.com/files/notice.pdf',
    },
  ]);

  assert.deepEqual(attachments, [
    {
      name: '通知.pdf',
      url: 'https://example.com/files/notice.pdf',
    },
  ]);
});

test('normalizeArticleAttachments supports legacy Chinese keys and mojibake keys', () => {
  const attachments = normalizeArticleAttachments(
    JSON.stringify([
      {
        名称: '附件一.docx',
        链接: 'https://example.com/files/1.docx',
      },
      {
        鍚嶇О: '附件二.xlsx',
        閾炬帴: 'https://example.com/files/2.xlsx',
      },
    ])
  );

  assert.deepEqual(attachments, [
    {
      name: '附件一.docx',
      url: 'https://example.com/files/1.docx',
    },
    {
      name: '附件二.xlsx',
      url: 'https://example.com/files/2.xlsx',
    },
  ]);
});

test('normalizeArticleAttachments falls back to generated names', () => {
  const attachments = normalizeArticleAttachments([
    {
      link: 'https://example.com/files/no-name.pdf',
    },
    {},
  ]);

  assert.deepEqual(attachments, [
    {
      name: 'https://example.com/files/no-name.pdf',
      url: 'https://example.com/files/no-name.pdf',
    },
    {
      name: '附件2',
      url: '',
    },
  ]);
});
