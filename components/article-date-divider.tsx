// OAP-app/components/article-date-divider.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '@/constants/palette';
import { formatDateLabelForDivider } from '@/utils/date-divider';

type ArticleDateDividerProps = {
  date: string;
};

export function ArticleDateDivider({ date }: ArticleDateDividerProps) {
  const label = formatDateLabelForDivider(date);

  return (
    <View style={styles.container}>
      <View style={styles.line} />
      <Text style={styles.label}>{label}</Text>
      <View style={styles.line} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    gap: 10,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.stone200,
  },
  label: {
    fontSize: 12,
    color: colors.stone400,
    fontWeight: '500',
  },
});
