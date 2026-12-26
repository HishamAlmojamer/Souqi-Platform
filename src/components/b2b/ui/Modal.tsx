import { useMemo, type ReactNode } from 'react';
import { Modal as RNModal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { MotionPressable } from '../motion';
import { radii, shadows, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useTheme } from '@/state/ThemeContext';

export type ModalProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  actions?: ReactNode;
  style?: StyleProp<ViewStyle>;
  closeLabel?: string;
};

/** Accessible themed dialog with backdrop dismissal and Android back handling. */
export function Modal({ visible, onClose, title, children, actions, style, closeLabel = 'إغلاق' }: ModalProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.center}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={closeLabel} />
        <View accessible accessibilityViewIsModal style={[styles.panel, style]}>
          <View style={styles.header}>
            {title ? <Text style={styles.title}>{title}</Text> : <View />}
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={closeLabel}
              onPress={onClose}
              style={styles.closeButton}
              pressedStyle={styles.closePressed}
              glow={false}
            >
              <Text style={styles.closeText}>×</Text>
            </MotionPressable>
          </View>
          <View style={styles.body}>{children}</View>
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
      </View>
    </RNModal>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
    panel: {
      width: '100%',
      maxWidth: 520,
      maxHeight: '85%',
      backgroundColor: colors.cardBg,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: colors.cardBorder,
      padding: spacing.lg,
      gap: spacing.md,
      ...shadows.soft,
    },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
    title: { flex: 1, fontFamily: fonts.semiBold, fontSize: 16, color: colors.textHeading, writingDirection: 'rtl' },
    closeButton: {
      minWidth: 44,
      minHeight: 44,
      borderRadius: radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.section,
    },
    closePressed: { backgroundColor: colors.border },
    closeText: { fontSize: 22, lineHeight: 24, color: colors.textSecondary },
    body: { gap: spacing.sm },
    actions: {
      flexDirection: 'row',
      justifyContent: 'flex-start',
      gap: spacing.sm,
      paddingTop: spacing.md,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
  });
}
