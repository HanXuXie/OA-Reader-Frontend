// OAP-app/components/filter-unit-tab.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type FilterUnitTabProps = {
  palette: Record<string, string>;
  selectedUnit: string | null;
  recentUnits: string[];
  visibleUnits: string[];
  canToggleUnits: boolean;
  unitExpanded: boolean;
  onUnitSelect: (unit: string | null) => void;
  onToggleExpand: () => void;
  styles: Record<string, any>;
};

export function FilterUnitTab({
  palette,
  selectedUnit,
  recentUnits,
  visibleUnits,
  canToggleUnits,
  unitExpanded,
  onUnitSelect,
  onToggleExpand,
  styles,
}: FilterUnitTabProps) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>{'发布单位'}</Text>
        {canToggleUnits && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unitExpanded ? '收起单位' : '展开单位'}
            onPress={onToggleExpand}
            style={({ pressed }) => [
              styles.sectionAction,
              pressed && styles.sectionActionPressed,
            ]}
          >
            <Text style={styles.sectionActionText}>
              {unitExpanded ? '收起' : '展开'}
            </Text>
          </Pressable>
        )}
      </View>
      {recentUnits.length > 0 && (
        <View style={styles.recentWrap}>
          <Text style={styles.recentLabel}>{'最近选用'}</Text>
          <View style={styles.chipGroup}>
            {recentUnits.map((unit) => (
              <Pressable
                key={`recent-${unit}`}
                accessibilityRole="button"
                accessibilityLabel={`最近选择${unit}`}
                onPress={() => onUnitSelect(unit)}
                style={({ pressed }) => [
                  styles.chip,
                  selectedUnit === unit && styles.chipSelected,
                  pressed && styles.chipPressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedUnit === unit && styles.chipTextSelected,
                  ]}
                >
                  {unit}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
      <View style={styles.chipGroup}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="全部发布单位"
          onPress={() => onUnitSelect(null)}
          style={({ pressed }) => [
            styles.chip,
            selectedUnit === null && styles.chipSelected,
            pressed && styles.chipPressed,
          ]}
        >
          <Text
            style={[
              styles.chipText,
              selectedUnit === null && styles.chipTextSelected,
            ]}
          >
            全部
          </Text>
        </Pressable>
        {selectedUnit && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`已选择${selectedUnit}`}
            onPress={() => onUnitSelect(selectedUnit)}
            style={({ pressed }) => [
              styles.chip,
              styles.chipSelected,
              pressed && styles.chipPressed,
            ]}
          >
            <Text style={[styles.chipText, styles.chipTextSelected]}>
              {selectedUnit}
            </Text>
          </Pressable>
        )}
        {visibleUnits.map((unit) => (
          <Pressable
            key={unit}
            accessibilityRole="button"
            accessibilityLabel={`选择${unit}`}
            onPress={() => onUnitSelect(unit)}
            style={({ pressed }) => [
              styles.chip,
              selectedUnit === unit && styles.chipSelected,
              pressed && styles.chipPressed,
            ]}
          >
            <Text
              style={[
                styles.chipText,
                selectedUnit === unit && styles.chipTextSelected,
              ]}
            >
              {unit}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
