import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { useReducedMotion } from '../motion';
import { radii, shadows, spacing, withAlpha, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

export type ToastTone = 'success' | 'warning' | 'danger' | 'info';

type ToastMessage = { id: number; message: string; tone: ToastTone };

type ToastContextValue = {
  show: (message: string, tone?: ToastTone, duration?: number) => void;
  hide: () => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

/** Non-blocking, auto-dismissing feedback. Wrap the app once with ToastProvider. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const reducedMotion = useReducedMotion();
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fade = useCallback(
    (toValue: number, onDone?: () => void) => {
      if (reducedMotion) {
        opacity.setValue(toValue);
        onDone?.();
        return;
      }
      Animated.timing(opacity, {
        toValue,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(onDone);
    },
    [opacity, reducedMotion],
  );

  const hide = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    fade(0, () => setToast(null));
  }, [fade]);

  const show = useCallback(
    (message: string, tone: ToastTone = 'info', duration = 3200) => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ id: Date.now(), message, tone });
      fade(1);
      timer.current = setTimeout(hide, duration);
    },
    [fade, hide],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const value = useMemo(() => ({ show, hide }), [show, hide]);
  const toneStyle = toast
    ? {
        success: { view: styles.success, text: styles.successText },
        warning: { view: styles.warning, text: styles.warningText },
        danger: { view: styles.danger, text: styles.dangerText },
        info: { view: styles.info, text: styles.infoText },
      }[toast.tone]
    : null;

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && toneStyle ? (
        <Animated.View
          pointerEvents="box-none"
          accessibilityLiveRegion="polite"
          accessibilityRole={toast.tone === 'danger' ? 'alert' : 'text'}
          style={[styles.host, { opacity }]}
        >
          <View style={[styles.toast, toneStyle.view, toast.tone === 'danger' && styles.alert]}>
            <Text style={[styles.text, toneStyle.text]}>{toast.message}</Text>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    host: {
      position: 'absolute',
      insetInline: spacing.lg,
      insetBlockEnd: spacing.xl,
      alignItems: 'center',
      zIndex: 50,
    },
    toast: {
      maxWidth: 520,
      width: '100%',
      borderRadius: radii.sm,
      borderWidth: 1,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      ...shadows.soft,
    },
    alert: { borderColor: withAlpha(colors.danger, 0.4) },
    text: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 20, writingDirection: 'rtl' },
    success: { backgroundColor: colors.successBg, borderColor: colors.success },
    successText: { color: colors.successText },
    warning: { backgroundColor: colors.warningBg, borderColor: colors.warning },
    warningText: { color: colors.warningText },
    danger: { backgroundColor: colors.dangerBg, borderColor: colors.danger },
    dangerText: { color: colors.dangerText },
    info: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
    infoText: { color: colors.accentDark },
  });
}
