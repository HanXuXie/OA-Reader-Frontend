import React from 'react';

import { ArticleActivityScreen } from '@/components/article-activity-screen';

export default function HistoryScreen() {
  return (
    <ArticleActivityScreen
      mode="history"
      title="OA观看记录"
      emptyTitle="还没有观看记录"
      emptyDescription="打开过的 OA 帖子会自动收录到这里，方便你回看最近浏览过的通知。"
    />
  );
}
