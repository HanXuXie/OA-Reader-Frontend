import React from 'react';
import { StyleSheet, View } from 'react-native';

import type { Palette } from '@/constants/palette';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePalette } from '@/hooks/use-palette';

type LoginShellCardProps = {
  left: React.ReactNode;
  right: React.ReactNode;
};

export function LoginShellCard({ left, right }: LoginShellCardProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = usePalette();
  const styles = createStyles(palette, colorScheme);

  return (
    <View style={styles.wrap}>
      <View style={styles.left}>{left}</View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

function createStyles(colors: Palette, colorScheme: 'light' | 'dark') {
  const isDark = colorScheme === 'dark';

  return StyleSheet.create({
    wrap: {
      width: '100%',
      backgroundColor: isDark ? 'rgba(20, 19, 18, 0.92)' : 'rgba(255,255,255,0.96)',
      borderRadius: 40,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.stone100,
      paddingHorizontal: 48,
      paddingVertical: 40,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 36,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.2 : 0.12,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    },
    left: {
      flex: 1,
      minWidth: 260,
      justifyContent: 'center',
    },
    right: {
      flex: 1,
      minWidth: 320,
      maxWidth: 520,
    },
  });
}

