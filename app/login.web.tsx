import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { AmbientBackground } from '@/components/ambient-background';
import { LoginShellCard } from '@/components/web/login-shell-card';
import type { Palette } from '@/constants/palette';
import { shadows } from '@/constants/shadows';
import { resetFavorites } from '@/hooks/use-favorites';
import { getApiBaseUrl } from '@/services/api';
import { setAuthToken } from '@/hooks/use-auth-token';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { usePalette } from '@/hooks/use-palette';
import { setUserProfileRaw } from '@/storage/auth-storage';

export default function LoginScreenWeb() {
  const router = useRouter();
  const colorScheme = useColorScheme() ?? 'light';
  const palette = usePalette();
  const { width } = useWindowDimensions();
  const isCompact = width < 768;
  const styles = useMemo(() => createStyles(palette, colorScheme, isCompact), [palette, colorScheme, isCompact]);
  const isDark = colorScheme === 'dark';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const apiBaseUrl = getApiBaseUrl();

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      setError('请输入账号和密码');
      return;
    }

    setError('');
    setIsSubmitting(true);

    try {
      const resp = await fetch(`${apiBaseUrl}/auth/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || '登录失败，请检查账号或密码');
        return;
      }

      await setUserProfileRaw(JSON.stringify(data.user || {}));
      resetFavorites();
      await setAuthToken(data.access_token || null);
      router.replace('/(tabs)');
    } catch (err) {
      console.error('[Login Web] 登录异常:', err);
      setError('网络异常，请稍后重试');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <AmbientBackground variant="login" />

      <KeyboardAvoidingView style={styles.flex}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <LoginShellCard
            left={
              <View style={styles.brandBlock}>
                <View style={styles.logoBox}>
                  <View style={styles.logoInner}>
                    <Image
                      source={require('../assets/images/icon.png')}
                      style={styles.logoImage}
                      resizeMode="contain"
                    />
                  </View>
                </View>
                <Text style={styles.title}>
                  OA{`\n`}
                  <Text style={styles.titleAccent}>Reader.</Text>
                </Text>
                <Text style={styles.subtitle}>每日摘要 · 尊享智能</Text>
              </View>
            }
            right={
              <View style={styles.formBlock}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>账号</Text>
                  <View style={styles.inputShell}>
                    <TextInput
                      value={username}
                      onChangeText={setUsername}
                      placeholder="请输入账号"
                      placeholderTextColor={isDark ? 'rgba(255,255,255,0.55)' : palette.stone300}
                      autoCapitalize="none"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>密码</Text>
                  <View style={styles.inputShell}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="请输入密码"
                      placeholderTextColor={isDark ? 'rgba(255,255,255,0.55)' : palette.stone300}
                      secureTextEntry
                      style={styles.input}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={handleLogin}
                  style={({ pressed }) => [
                    styles.loginButton,
                    isSubmitting && styles.loginButtonDisabled,
                    pressed && styles.loginButtonPressed,
                  ]}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={isDark ? palette.white : palette.gold400} />
                      <Text style={styles.loginButtonText}>登录中...</Text>
                    </View>
                  ) : (
                    <>
                      <Text style={styles.loginButtonText}>登录</Text>
                      <View style={styles.loginButtonIcon}>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={22}
                          color={isDark ? palette.white : palette.gold400}
                        />
                      </View>
                    </>
                  )}
                </Pressable>

                {!!error && <Text style={styles.errorText}>{error}</Text>}

                <View style={styles.secureRow}>
                  <Image
                    source={require('../assets/images/icon.png')}
                    style={styles.secureIcon}
                    resizeMode="contain"
                  />
                  <Text style={styles.secureText}>ENTERPRISE SECURE</Text>
                </View>
              </View>
            }
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function createStyles(colors: Palette, colorScheme: 'light' | 'dark', isCompact: boolean) {
  const isDark = colorScheme === 'dark';

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.surface,
    },
    flex: {
      flex: 1,
    },
    page: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: isCompact ? 16 : 20,
      paddingVertical: isCompact ? 16 : 24,
    },
    brandBlock: {
      gap: isCompact ? 8 : 12,
      alignItems: isCompact ? 'center' : 'flex-start',
    },
    logoBox: {
      width: isCompact ? 72 : 96,
      height: isCompact ? 72 : 96,
      borderRadius: isCompact ? 20 : 28,
      backgroundColor: colors.stone900,
      padding: 2,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.logo,
    },
    logoInner: {
      width: '100%',
      height: '100%',
      borderRadius: isCompact ? 18 : 26,
      backgroundColor: colors.white,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
    },
    logoImage: {
      width: '100%',
      height: '100%',
    },
    title: {
      fontSize: isCompact ? 48 : 64,
      fontWeight: '800',
      color: colors.stone900,
      lineHeight: isCompact ? 48 : 64,
      letterSpacing: -1,
      textAlign: isCompact ? 'center' : 'left',
    },
    titleAccent: {
      color: colors.gold500,
      fontWeight: '800',
    },
    subtitle: {
      color: colors.stone500,
      fontSize: isCompact ? 14 : 16,
      fontWeight: '700',
      letterSpacing: 0.5,
      textAlign: isCompact ? 'center' : 'left',
    },
    formBlock: {
      gap: 18,
    },
    inputGroup: {
      gap: 8,
    },
    inputLabel: {
      fontSize: 16,
      fontWeight: '700',
      color: isDark ? colors.stone900 : colors.imperial600,
    },
    inputShell: {
      backgroundColor: isDark ? 'rgba(20, 19, 18, 0.92)' : '#f4f4f4',
      borderRadius: 28,
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.85)',
      paddingHorizontal: 20,
      paddingVertical: 4,
      ...shadows.softSubtle,
    },
    input: {
      height: 48,
      fontSize: 16,
      color: colors.stone900,
      fontWeight: '500',
    },
    loginButton: {
      marginTop: 8,
      height: 64,
      backgroundColor: colors.stone900,
      borderRadius: 32,
      paddingLeft: 28,
      paddingRight: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.stone800,
      ...shadows.primary,
    },
    loginButtonPressed: {
      transform: [{ scale: 0.98 }],
    },
    loginButtonDisabled: {
      opacity: 0.8,
    },
    loadingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    loginButtonText: {
      color: isDark ? colors.white : colors.gold50,
      fontSize: 18,
      fontWeight: '700',
    },
    loginButtonIcon: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.08)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    secureRow: {
      marginTop: 10,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      opacity: 0.7,
    },
    secureIcon: {
      width: 14,
      height: 14,
      borderRadius: 3,
    },
    secureText: {
      fontSize: 12,
      letterSpacing: 4,
      fontWeight: '700',
      color: isDark ? colors.stone700 : colors.stone500,
    },
    errorText: {
      color: colors.imperial600,
      fontSize: 12,
      fontWeight: '600',
      textAlign: 'center',
    },
  });
}
