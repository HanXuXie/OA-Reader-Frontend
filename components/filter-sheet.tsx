import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FilterDateTab } from '@/components/filter-date-tab';
import { FilterUnitTab } from '@/components/filter-unit-tab';

import type { FilterTab } from '@/hooks/use-filter';

type FilterSheetProps = {
  visible: boolean;
  activeTab: FilterTab;
  onTabChange: (tab: FilterTab) => void;
  onClose: () => void;
  onApply: () => void;
  onClear: () => void;
  filterActive: boolean;
  filterCountText: string;
  palette: Record<string, string>;
  filterLoading: boolean;
  filterLoadComplete: boolean;
  filterBaseArticlesCount: number;

  // Unit tab props
  selectedUnit: string | null;
  recentUnits: string[];
  visibleUnits: string[];
  canToggleUnits: boolean;
  unitExpanded: boolean;
  onUnitSelect: (unit: string | null) => void;
  onToggleExpand: () => void;

  // Date tab props
  isDefaultRange: boolean;
  selectedRange: { start: string; end: string } | null;
  calendarCells: Array<{ day: number; dateKey: string; enabled: boolean } | null>;
  canGoPrevMonth: boolean;
  canGoNextMonth: boolean;
  calendarMonth: string;
  onCalendarPrev: () => void;
  onCalendarNext: () => void;
  onDateSelect: (dateKey: string) => void;
  onResetToToday: () => void;

  styles: Record<string, any>;
};

export function FilterSheet({
  visible,
  activeTab,
  onTabChange,
  onClose,
  onApply,
  onClear,
  filterActive,
  filterCountText,
  palette,
  filterLoading,
  filterLoadComplete,
  filterBaseArticlesCount,
  selectedUnit,
  recentUnits,
  visibleUnits,
  canToggleUnits,
  unitExpanded,
  onUnitSelect,
  onToggleExpand,
  isDefaultRange,
  selectedRange,
  calendarCells,
  canGoPrevMonth,
  canGoNextMonth,
  calendarMonth,
  onCalendarPrev,
  onCalendarNext,
  onDateSelect,
  onResetToToday,
  styles: fs,
}: FilterSheetProps) {
  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onApply}
    >
      <View style={ownStyles.overlay}>
        <Pressable style={ownStyles.backdrop} onPress={onApply} />
        <View style={ownStyles.card}>
          {/* Header */}
          <View style={ownStyles.header}>
            <View>
              <Text style={ownStyles.title}>{'筛选通知'}</Text>
              <Text style={ownStyles.sub}>{filterCountText}</Text>
            </View>
            {filterActive && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="清除筛选"
                onPress={onClear}
                style={({ pressed }) => [
                  ownStyles.clearButton,
                  pressed && ownStyles.clearButtonPressed,
                ]}
              >
                <Text style={ownStyles.clearButtonText}>{'清除'}</Text>
              </Pressable>
            )}
          </View>

          {/* Tab bar */}
          <View style={ownStyles.tabBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="日期筛选"
              onPress={() => onTabChange('date')}
              style={[
                ownStyles.tab,
                activeTab === 'date' && ownStyles.tabActive,
              ]}
            >
              <Text
                style={[
                  ownStyles.tabText,
                  activeTab === 'date' && ownStyles.tabTextActive,
                ]}
              >
                日期
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="发布单位筛选"
              onPress={() => onTabChange('unit')}
              style={[
                ownStyles.tab,
                activeTab === 'unit' && ownStyles.tabActive,
              ]}
            >
              <Text
                style={[
                  ownStyles.tabText,
                  activeTab === 'unit' && ownStyles.tabTextActive,
                ]}
              >
                发布单位
              </Text>
            </Pressable>
          </View>

          {/* Tab content */}
          <ScrollView
            style={ownStyles.body}
            contentContainerStyle={ownStyles.bodyContent}
            showsVerticalScrollIndicator={false}
          >
            {activeTab === 'date' ? (
              <FilterDateTab
                palette={palette}
                isDefaultRange={isDefaultRange}
                selectedRange={selectedRange}
                calendarCells={calendarCells}
                canGoPrevMonth={canGoPrevMonth}
                canGoNextMonth={canGoNextMonth}
                calendarMonth={calendarMonth}
                onCalendarPrev={onCalendarPrev}
                onCalendarNext={onCalendarNext}
                onDateSelect={onDateSelect}
                onResetToToday={onResetToToday}
                styles={fs}
              />
            ) : (
              <FilterUnitTab
                palette={palette}
                selectedUnit={selectedUnit}
                recentUnits={recentUnits}
                visibleUnits={visibleUnits}
                canToggleUnits={canToggleUnits}
                unitExpanded={unitExpanded}
                onUnitSelect={onUnitSelect}
                onToggleExpand={onToggleExpand}
                styles={fs}
              />
            )}

            {filterLoading && (
              <View style={ownStyles.loadingRow}>
                <ActivityIndicator size="small" color={palette.gold500} />
                <Text style={ownStyles.loadingText}>正在加载更多筛选项...</Text>
              </View>
            )}
            {!filterLoading && filterLoadComplete && filterBaseArticlesCount === 0 && (
              <Text style={ownStyles.emptyHint}>暂无可筛选的文章</Text>
            )}
          </ScrollView>

          {/* Done button */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="完成筛选"
            onPress={onApply}
            style={({ pressed }) => [
              ownStyles.confirmButton,
              pressed && ownStyles.confirmButtonPressed,
            ]}
          >
            <Text style={ownStyles.confirmButtonText}>{'完成'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const ownStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  card: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    maxHeight: '85%',
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1c1917',
  },
  sub: {
    fontSize: 12,
    color: '#a8a29e',
    marginTop: 2,
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#fef3c7',
  },
  clearButtonPressed: {
    opacity: 0.7,
  },
  clearButtonText: {
    fontSize: 13,
    color: '#b45309',
    fontWeight: '600',
  },
  tabBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 4,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: '#f5f5f4',
  },
  tabActive: {
    backgroundColor: '#1c1917',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#78716c',
  },
  tabTextActive: {
    color: '#ffffff',
  },
  body: {
    paddingHorizontal: 20,
  },
  bodyContent: {
    paddingBottom: 8,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
  },
  loadingText: {
    fontSize: 12,
    color: '#a8a29e',
  },
  emptyHint: {
    fontSize: 12,
    color: '#a8a29e',
    textAlign: 'center',
    paddingVertical: 12,
  },
  confirmButton: {
    marginHorizontal: 20,
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#1c1917',
    alignItems: 'center',
  },
  confirmButtonPressed: {
    opacity: 0.85,
  },
  confirmButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ffffff',
  },
});
