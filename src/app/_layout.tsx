import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Cairo_400Regular, Cairo_500Medium, Cairo_600SemiBold, Cairo_700Bold } from '@expo-google-fonts/cairo';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '../theme.css';

import { AssistantFloatingButton } from '@/components/b2b/AssistantIcon';
import { RouteGuard } from '@/components/b2b/RouteGuard';
import { useReducedMotion } from '@/components/b2b/motion';
import { ToastProvider } from '@/components/b2b/ui';
import { fontFamilies } from '@/components/b2b/typography';
import { AuthProvider } from '@/state/AuthContext';
import { LanguageProvider } from '@/state/LanguageContext';
import { ThemeProvider, useTheme } from '@/state/ThemeContext';
import { durations } from '@/theme/design';
import { injectWebTheme } from '@/theme/webTheme';

injectWebTheme();

function AppStack() {
  const { colors, isDark } = useTheme();
  const reducedMotion = useReducedMotion();

  return (
    <View style={{ flex: 1, backgroundColor: colors.pageBg }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.pageBg },
          animation: reducedMotion ? 'none' : 'fade_from_bottom',
          animationDuration: reducedMotion ? 0 : durations.normal,
        }}
      />
      <AssistantFloatingButton />
    </View>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 2,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [fontsLoaded, fontError] = useFonts({
    [fontFamilies.ar.regular]: Cairo_400Regular,
    [fontFamilies.ar.medium]: Cairo_500Medium,
    [fontFamilies.ar.semiBold]: Cairo_600SemiBold,
    [fontFamilies.ar.bold]: Cairo_700Bold,
    [fontFamilies.en.regular]: Inter_400Regular,
    [fontFamilies.en.medium]: Inter_500Medium,
    [fontFamilies.en.semiBold]: Inter_600SemiBold,
    [fontFamilies.en.bold]: Inter_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <ToastProvider>
                <RouteGuard>
                  <AppStack />
                </RouteGuard>
              </ToastProvider>
            </AuthProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
