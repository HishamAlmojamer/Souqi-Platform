import { Platform } from 'react-native';

type HapticStyle = 'light' | 'medium' | 'heavy' | 'selection' | 'success' | 'warning' | 'error';

let haptics: typeof import('expo-haptics') | null | undefined;

async function getHaptics() {
  if (haptics !== undefined) return haptics;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    haptics = require('expo-haptics') as typeof import('expo-haptics');
  } catch {
    haptics = null;
  }
  return haptics;
}

/** Fire-and-forget haptic feedback; no-op on web or when unavailable. */
export function haptic(style: HapticStyle = 'light') {
  if (Platform.OS === 'web') return;
  void getHaptics().then((mod) => {
    if (!mod) return;
    if (style === 'selection') {
      void mod.selectionAsync();
      return;
    }
    if (style === 'success' || style === 'warning' || style === 'error') {
      const notification = {
        success: mod.NotificationFeedbackType.Success,
        warning: mod.NotificationFeedbackType.Warning,
        error: mod.NotificationFeedbackType.Error,
      } as const;
      void mod.notificationAsync(notification[style]);
      return;
    }
    const map = {
      light: mod.ImpactFeedbackStyle.Light,
      medium: mod.ImpactFeedbackStyle.Medium,
      heavy: mod.ImpactFeedbackStyle.Heavy,
    } as const;
    void mod.impactAsync(map[style]);
  });
}
