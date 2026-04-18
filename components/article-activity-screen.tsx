import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { CaretLeft, Trash } from 'phosphor-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AmbientBackground } from '@/components/ambient-background';
import { ArticleCard } from '@/components/article-card';
import { ArticleDetailSheet } from '@/components/article-detail-sheet';
import { BottomDock } from '@/components/bottom-dock';
import { TopBar } from '@/components/top-bar';
import { getTabContentBottomPadding } from '@/constants/layout-metrics';
import type { Palette } from '@/constants/palette';
import { shadows } from '@/constants/shadows';
import { useArticleActivity } from '@/hooks/use-article-activity';
import { useAuthToken } from '@/hooks/use-auth-token';
import { usePalette } from '@/hooks/use-palette';
import { fetchArticleDetail } from '@/services/articles';
import { getCachedArticleDetail, setCachedArticleDetail } from '@/storage/article-storage';
import type { Article, ArticleDetail } from '@/types/article';
import { getAttachmentsCount, getPriority } from '@/utils/article';
import { formatDateLabel } from '@/utils/date';

type ArticleActivityScreenProps = {
  mode: 'favorites' | 'history';
  title: string;
  emptyTitle: string;
  emptyDescription: string;
};

export function ArticleActivityScreen({
  mode,
  title,
  emptyTitle,
  emptyDescription,
}: ArticleActivityScreenProps) {
  const router = useRouter();
  const token = useAuthToken();
  const palette = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const {
    favoriteArticles,
    historyArticles,
    favoriteIds,
    historyIds,
    isLoading,
    isLoaded,
    error,
    reload,
    toggleFavorite,
    addHistory,
    clearHistory,
  } = useArticleActivity();

  const [activeArticle, setActiveArticle] = useState<Article | null>(null);
  const [activeDetail, setActiveDetail] = useState<ArticleDetail | null>(null);
  const [sheetVisible, setSheetVisible] = useState(false);

  const articles = mode === 'favorites' ? favoriteArticles : historyArticles;
  const shouldShowErrorState = !!error && !isLoaded;

  const handleOpenArticle = useCallback(
    async (article: Article) => {
      void addHistory(article);
      setActiveArticle(article);
      setSheetVisible(true);

      const cached = await getCachedArticleDetail(article.id);
      if (cached) {
        setActiveDetail(cached);
        return;
      }

      setActiveDetail(null);
      try {
        const detail = await fetchArticleDetail(article.id, token);
        setActiveDetail(detail);
        await setCachedArticleDetail(detail);
      } catch {
        setActiveDetail(null);
      }
    },
    [addHistory, token]
  );

  const handleCloseArticle = useCallback(() => {
    setSheetVisible(false);
    setActiveArticle(null);
    setActiveDetail(null);
  }, []);

  const handleToggleFavorite = useCallback(
    async (article: Article) => {
      const result = await toggleFavorite(article);
      if (!result.ok) {
        Alert.alert('收藏失败', result.error);
      }
    },
    [toggleFavorite]
  );

  const handleClearHistory = useCallback(() => {
    Alert.alert('清空观看记录', '确定清空全部 OA 观看记录吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '清空',
        style: 'destructive',
        onPress: () => {
          void clearHistory().then((result) => {
            if (!result.ok) {
              Alert.alert('清空失败', result.error);
            }
          });
        },
      },
    ]);
  }, [clearHistory]);

  const renderItem = useCallback(
    ({ item, index }: { item: Article; index: number }) => {
      const attachmentsCount = getAttachmentsCount(item.attachments);
      const priority = getPriority(item.title);
      return (
        <ArticleCard
          article={item}
          index={index}
          isRead={!!historyIds[item.id]}
          isFavorited={!!favoriteIds[item.id]}
          attachmentsCount={attachmentsCount}
          priority={priority}
          onPress={(nextArticle) => {
            void handleOpenArticle(nextArticle);
          }}
          onToggleFavorite={(nextArticle) => {
            void handleToggleFavorite(nextArticle);
          }}
        />
      );
    },
    [favoriteIds, handleOpenArticle, handleToggleFavorite, historyIds]
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <AmbientBackground variant="explore" />
      <TopBar
        variant="explore"
        title={title}
        dateText={formatDateLabel()}
        actions={
          mode === 'history' && articles.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="清空观看记录"
              onPress={handleClearHistory}
              style={({ pressed }) => [
                styles.actionButton,
                pressed && styles.actionButtonPressed,
              ]}
            >
              <Trash size={16} color={palette.imperial600} weight="bold" />
            </Pressable>
          ) : undefined
        }
      />

      <View style={styles.content}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        >
          <CaretLeft size={16} color={palette.stone500} weight="bold" />
          <Text style={styles.backButtonText}>返回个人中心</Text>
        </Pressable>

        {!isLoaded && isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={palette.gold400} />
            <Text style={styles.loadingText}>正在加载 OA 帖子...</Text>
          </View>
        ) : shouldShowErrorState ? (
          <View style={styles.feedbackCard}>
            <Text style={styles.feedbackTitle}>收藏与历史服务暂不可用</Text>
            <Text style={styles.feedbackDescription}>{error}</Text>
            <Pressable
              onPress={() => void reload()}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.retryButtonPressed,
              ]}
            >
              <Text style={styles.retryButtonText}>重新加载</Text>
            </Pressable>
          </View>
        ) : articles.length === 0 ? (
          <View style={styles.feedbackCard}>
            <Text style={styles.feedbackTitle}>{emptyTitle}</Text>
            <Text style={styles.feedbackDescription}>{emptyDescription}</Text>
          </View>
        ) : (
          <FlatList
            data={articles}
            keyExtractor={(item) => item.id.toString()}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>

      <BottomDock
        activeTab="settings"
        onHome={() => router.navigate('/(tabs)')}
        onAi={() => router.navigate('/(tabs)/explore')}
        onSettings={() => router.navigate('/(tabs)/settings')}
      />

      <ArticleDetailSheet
        visible={sheetVisible}
        article={activeArticle}
        detail={activeDetail}
        onClose={handleCloseArticle}
      />
    </SafeAreaView>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    content: {
      flex: 1,
      paddingHorizontal: 20,
      paddingTop: 8,
    },
    backButton: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 999,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.stone100,
      ...shadows.cardSoft,
    },
    backButtonPressed: {
      transform: [{ scale: 0.98 }],
    },
    backButtonText: {
      fontSize: 12,
      fontWeight: '700',
      color: colors.stone600,
    },
    listContent: {
      paddingTop: 18,
      paddingBottom: getTabContentBottomPadding(8),
    },
    loadingWrap: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
    },
    loadingText: {
      fontSize: 13,
      color: colors.stone500,
      fontWeight: '600',
    },
    feedbackCard: {
      marginTop: 18,
      padding: 28,
      borderRadius: 28,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.stone100,
      ...shadows.cardSoft,
    },
    feedbackTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: colors.stone900,
      marginBottom: 8,
    },
    feedbackDescription: {
      fontSize: 13,
      lineHeight: 22,
      color: colors.stone500,
    },
    retryButton: {
      alignSelf: 'flex-start',
      marginTop: 18,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 999,
      backgroundColor: colors.stone900,
    },
    retryButtonPressed: {
      transform: [{ scale: 0.98 }],
    },
    retryButtonText: {
      color: colors.white,
      fontSize: 12,
      fontWeight: '700',
    },
    actionButton: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.imperial100,
    },
    actionButtonPressed: {
      transform: [{ scale: 0.96 }],
    },
  });
}
