import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FontDisplay, useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RouteGuard } from '@/components/b2b/RouteGuard';
import { fonts } from '@/components/b2b/typography';
import { AuthProvider } from '@/state/AuthContext';
import { LanguageProvider } from '@/state/LanguageContext';
import { ThemeProvider, useTheme } from '@/state/ThemeContext';

function AppStack() {
  const { colors, isDark } = useTheme();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.pageBg },
        }}
      />
    </>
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
    [fonts.regular]: {
      uri: require('../../assets/fonts/IBMPlexSansArabic-Regular.ttf'),
      display: FontDisplay.SWAP,
    },
    [fonts.medium]: {
      uri: require('../../assets/fonts/IBMPlexSansArabic-Medium.ttf'),
      display: FontDisplay.SWAP,
    },
    [fonts.semiBold]: {
      uri: require('../../assets/fonts/IBMPlexSansArabic-SemiBold.ttf'),
      display: FontDisplay.SWAP,
    },
    [fonts.bold]: {
      uri: require('../../assets/fonts/IBMPlexSansArabic-Bold.ttf'),
      display: FontDisplay.SWAP,
    },
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <LanguageProvider>
        <ThemeProvider>
          <AuthProvider>
            <QueryClientProvider client={queryClient}>
              <RouteGuard>
                <AppStack />
              </RouteGuard>
            </QueryClientProvider>
          </AuthProvider>
        </ThemeProvider>
      </LanguageProvider>
    </SafeAreaProvider>
  );
}
