// OAP-app/components/article-list.tsx
import React, { useCallback } from 'react';
import {
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
} from 'react-native';

import { ArticleCard } from '@/components/article-card';
import { ArticleDateDivider } from '@/components/article-date-divider';
import { HomeEmptyState } from '@/components/home-empty-state';
import { colors } from '@/constants/palette';
import { getTabContentBottomPadding } from '@/constants/layout-metrics';
import { getAttachmentsCount, getPriority } from '@/utils/article';
import { isDifferentDay } from '@/utils/date-divider';

import type { Article } from '@/types/article';

type ArticleListProps = {
  articles: Article[];
  readIds: Record<number, boolean>;
  favoriteIds: Record<number, boolean>;
  isRefreshing: boolean;
  onRefresh: () => void;
  onOpenArticle: (article: Article) => void;
  onToggleFavorite: (article: Article) => void;
  onScrollStateChange?: (scrolled: boolean) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
  isLoadingMore?: boolean;
};

export function ArticleList({
  articles,
  readIds,
  favoriteIds,
  isRefreshing,
  onRefresh,
  onOpenArticle,
  onToggleFavorite,
  onScrollStateChange,
  onLoadMore,
  hasMore = false,
  isLoadingMore = false,
}: ArticleListProps) {
  const renderItem = useCallback(
    ({ item, index }: { item: Article; index: number }) => {
      const attachmentsCount = getAttachmentsCount(item.attachments);
      const priority = getPriority(item.title);
      const isRead = !!readIds[item.id];
      const showDivider = index > 0 && isDifferentDay(articles[index - 1], item);

      return (
        <>
          {showDivider && <ArticleDateDivider date={item.published_on ?? ''} />}
          <ArticleCard
            article={item}
            index={index}
            isRead={isRead}
            isFavorited={!!favoriteIds[item.id]}
            attachmentsCount={attachmentsCount}
            priority={priority}
            onPress={(article) => {
              void onOpenArticle(article);
            }}
            onToggleFavorite={(article) => {
              void onToggleFavorite(article);
            }}
          />
        </>
      );
    },
    [articles, favoriteIds, onOpenArticle, onToggleFavorite, readIds]
  );

  return (
    <FlatList
      data={articles}
      keyExtractor={(item) => item.id.toString()}
      renderItem={renderItem}
      contentContainerStyle={styles.listContent}
      showsVerticalScrollIndicator={false}
      onScroll={(event) =>
        onScrollStateChange?.(event.nativeEvent.contentOffset.y > 20)
      }
      scrollEventThrottle={16}
      removeClippedSubviews={Platform.OS === 'android'}
      initialNumToRender={6}
      maxToRenderPerBatch={6}
      updateCellsBatchingPeriod={50}
      windowSize={5}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={onRefresh}
          tintColor={colors.gold500}
        />
      }
      ListEmptyComponent={<HomeEmptyState />}
      onEndReached={() => {
        if (hasMore && !isLoadingMore && onLoadMore) {
          onLoadMore();
        }
      }}
      onEndReachedThreshold={0.3}
    />
  );
}

const styles = StyleSheet.create({
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: getTabContentBottomPadding(8),
  },
});
