import React from 'react';

import { FavoritesScreen } from '@/components/favorites-screen';

export default function FavoritesRoute() {
  return (
    <FavoritesScreen
      title="OA帖子收藏"
      emptyTitle="还没有收藏文章"
      emptyDescription="你可以在首页卡片或文章详情里点击收藏，之后就能在这里快速回看。"
    />
  );
}
