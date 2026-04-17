import React from 'react';

import { ArticleActivityScreen } from '@/components/article-activity-screen';

export default function FavoritesScreen() {
  return (
    <ArticleActivityScreen
      mode="favorites"
      title="OA帖子收藏"
      emptyTitle="还没有收藏帖子"
      emptyDescription="你可以在首页卡片或帖子详情里点击收藏，之后就能在这里快速回看。"
    />
  );
}
