import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Palette } from '@/constants/palette';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePalette } from '@/hooks/use-palette';

const BREAKPOINT_TABLET = 768;

type LoginShellCardProps = {
  left: React.ReactNode;
  right: React.ReactNode;
};

export function LoginShellCard({ left, right }: LoginShellCardProps) {
  const colorScheme = useColorScheme() ?? 'light';
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const isCompact = width < BREAKPOINT_TABLET;
  const styles = createStyles(palette, colorScheme, isCompact);

  return (
    <View style={styles.wrap}>
      <View style={styles.left}>{left}</View>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

function createStyles(colors: Palette, colorScheme: 'light' | 'dark', isCompact: boolean) {
  const isDark = colorScheme === 'dark';

  return StyleSheet.create({
    wrap: {
      width: '100%',
      backgroundColor: isDark ? 'rgba(20, 19, 18, 0.92)' : 'rgba(255,255,255,0.96)',
      borderRadius: isCompact ? 24 : 40,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.stone100,
      paddingHorizontal: isCompact ? 24 : 48,
      paddingVertical: isCompact ? 28 : 40,
      flexDirection: isCompact ? 'column' : 'row',
      alignItems: isCompact ? 'stretch' : 'center',
      justifyContent: 'space-between',
      gap: isCompact ? 28 : 36,
      shadowColor: '#000',
      shadowOpacity: isDark ? 0.2 : 0.12,
      shadowRadius: 24,
      shadowOffset: { width: 0, height: 10 },
      elevation: 10,
    },
    left: {
      flex: isCompact ? undefined : 1,
      justifyContent: 'center',
    },
    right: {
      flex: isCompact ? undefined : 1,
      maxWidth: isCompact ? undefined : 520,
    },
  });
}

