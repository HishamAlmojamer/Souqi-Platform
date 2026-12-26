import { StyleSheet } from '@/components/b2b/rn';
import { useMemo } from 'react';

import { colors as staticColors, getThemeMode, radii, spacing, withAlpha } from './palette';
import { containerStyle } from './responsive';
import { useTheme } from '@/state/ThemeContext';

function make(colors: any) {
  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.pageBg },
    page: { paddingBottom: 32 },
    content: { ...containerStyle, paddingTop: 28 },
    headingRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    headingCopy: { flex: 1, minWidth: 220, alignItems: 'flex-end' },
    kicker: { color: colors.accent, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
    pageTitle: { color: colors.text, fontSize: 28, fontWeight: '900', marginTop: 8, textAlign: 'right', writingDirection: 'rtl' },
    pageSubtitle: { color: colors.textMuted, fontSize: 10, marginTop: 6, textAlign: 'right', writingDirection: 'rtl' },
    returnButton: { minHeight: 42, borderRadius: 8, paddingHorizontal: 14, backgroundColor: colors.accentSoft, justifyContent: 'center' },
    returnButtonText: { color: colors.accentDark, fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
    panel: { backgroundColor: colors.cardBg, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radii.md, padding: spacing.lg },
    panelTitle: { color: colors.text, fontSize: 13, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
    panelHint: { color: colors.textMuted, fontSize: 9, marginTop: 6, textAlign: 'right', lineHeight: 17, writingDirection: 'rtl' },
    panelSubtitle: { color: colors.textMuted, fontSize: 10, marginTop: 4, marginBottom: spacing.md, textAlign: 'right', writingDirection: 'rtl' },
    list: { marginTop: 14, gap: 10 },
    row: { borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radii.md, padding: 14, backgroundColor: colors.surfaceAlt, gap: 8 },
    rowTop: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
    rowCopy: { flex: 1, minWidth: 180, alignItems: 'flex-end', gap: 4 },
    rowTitle: { color: colors.text, fontSize: 11, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
    rowMeta: { color: colors.textMuted, fontSize: 9, textAlign: 'right', lineHeight: 17, writingDirection: 'rtl' },
    metricGrid: { marginTop: 14, flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 10 },
    metricCard: { minWidth: 96, flex: 1, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radii.md, backgroundColor: colors.surfaceAlt, padding: 12, alignItems: 'flex-end', gap: 4 },
    metricValue: { color: colors.text, fontSize: 17, fontWeight: '900', writingDirection: 'rtl', fontVariant: ['tabular-nums'] as ('tabular-nums')[] },
    metricLabel: { color: colors.textMuted, fontSize: 9, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
    filterRow: { marginTop: 14, flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
    filterChip: { minHeight: 36, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardBg, justifyContent: 'center' },
    filterChipActive: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
    filterChipText: { color: colors.textMuted, fontSize: 9, fontWeight: '800', writingDirection: 'rtl' },
    filterChipTextActive: { color: colors.accentDark },
    actionRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, marginTop: 4 },
    primaryButton: { minHeight: 42, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.buttonPrimaryBg, justifyContent: 'center', alignItems: 'center' },
    primaryButtonText: { color: colors.buttonPrimaryText, fontSize: 10, fontWeight: '900', writingDirection: 'rtl' },
    secondaryButton: { minHeight: 42, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.accentSoft, justifyContent: 'center', alignItems: 'center' },
    secondaryButtonText: { color: colors.accentDark, fontSize: 10, fontWeight: '900', writingDirection: 'rtl' },
    ghostButton: { minHeight: 42, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardBg, justifyContent: 'center', alignItems: 'center' },
    ghostButtonText: { color: colors.textSoft, fontSize: 10, fontWeight: '800', writingDirection: 'rtl' },
    buttonDisabled: { opacity: 0.55 },
    dangerButton: { backgroundColor: colors.dangerBg, borderWidth: 1, borderColor: withAlpha(colors.danger, 0.2) },
    dangerButtonText: { color: colors.dangerText },
    infoButton: { backgroundColor: colors.infoBg, borderWidth: 1, borderColor: withAlpha(colors.info, 0.2) },
    infoButtonText: { color: colors.infoText },
    dangerChip: { borderColor: withAlpha(colors.danger, 0.4) },
    dangerText: { color: colors.dangerText },
    warningText: { color: colors.warningText },
    infoText: { color: colors.infoText },
    formGrid: { marginTop: 14, gap: 12 },
    field: { gap: 6 },
    label: { color: colors.textSoft, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
    input: { minHeight: 46, borderWidth: 1, borderColor: colors.inputBorder, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.inputBg, color: colors.text, fontSize: 10, textAlign: 'right', writingDirection: 'rtl' },
    textArea: { minHeight: 92, paddingTop: 12, textAlignVertical: 'top' },
    fieldHint: { color: colors.textMuted, fontSize: 8, lineHeight: 15, textAlign: 'right', writingDirection: 'rtl' },
    divider: { height: 1, backgroundColor: colors.border, marginTop: 16 },
    emptyWrap: { marginTop: 14 },
    inlineActions: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8 },
    // legacy keys used by some screens
    grid: { marginTop: spacing.xl, gap: spacing.lg },
    gridWide: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'flex-start' },
    mainColumn: { flex: 1.5, minWidth: 280 },
    sideColumn: { flex: 0.8, minWidth: 260 },
    card: { backgroundColor: colors.cardBg, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: radii.md, padding: spacing.lg },
    cardHeader: { flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
    cardTitle: { color: colors.text, fontSize: 15, fontWeight: '900', textAlign: 'right', writingDirection: 'rtl' },
    meta: { color: colors.textMuted, fontSize: 10, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
    body: { color: colors.textSoft, fontSize: 11, lineHeight: 18, marginTop: spacing.md, textAlign: 'right', writingDirection: 'rtl' },
    chipRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.md },
    chip: { minHeight: 32, paddingHorizontal: 11, borderRadius: 7, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
    chipActive: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accent },
    chipText: { color: colors.textSoft, fontSize: 9, fontWeight: '700', writingDirection: 'rtl' },
    chipTextActive: { color: colors.accentDark, fontWeight: '900' },
    inputMultiline: { minHeight: 90, paddingTop: 10, textAlignVertical: 'top' },
    button: { minHeight: 42, borderRadius: 8, backgroundColor: colors.buttonPrimaryBg, justifyContent: 'center', alignItems: 'center', paddingHorizontal: spacing.lg },
    buttonDark: { backgroundColor: colors.obsidian },
    buttonText: { color: colors.buttonPrimaryText, fontSize: 11, fontWeight: '900', writingDirection: 'rtl' },
    buttonTextLight: { color: colors.onDark },
    buttonRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
    detailRow: { flexDirection: 'row-reverse', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
    detailLabel: { color: colors.textMuted, fontSize: 10, writingDirection: 'rtl' },
    detailValue: { color: colors.text, fontSize: 10, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
    empty: { color: colors.textMuted, fontSize: 10, textAlign: 'right', writingDirection: 'rtl', paddingVertical: spacing.lg },
    messageBubble: { maxWidth: '82%', backgroundColor: colors.surfaceAlt, borderRadius: radii.md, paddingHorizontal: spacing.md, paddingVertical: 10 },
    messageMine: { backgroundColor: colors.accentSoft, alignSelf: 'flex-end' },
    messageText: { color: colors.text, fontSize: 11, lineHeight: 17, textAlign: 'right', writingDirection: 'rtl' },
    messageMeta: { color: colors.textMuted, fontSize: 8, marginTop: 5, textAlign: 'right', writingDirection: 'rtl' },
    timeline: { gap: spacing.md, marginTop: spacing.md },
    timelineItem: { flexDirection: 'row-reverse', gap: spacing.md, alignItems: 'flex-start' },
    timelineDot: { width: 10, height: 10, borderRadius: 5, marginTop: 4 },
    timelineCopy: { flex: 1, alignItems: 'flex-end' },
  });
}

export function useLifecycleStyles() {
  const { colors } = useTheme();
  return useMemo(() => make(colors), [colors]);
}

type LifecycleStyles = ReturnType<typeof make>;
let cachedMode = getThemeMode();
let cachedStyles: LifecycleStyles = make(staticColors);

/**
 * Backward-compatible export for screens that have not migrated to the hook.
 * Reads the active palette on access so light/dark switching still works.
 */
export const lifecycleStyles: LifecycleStyles = new Proxy({} as LifecycleStyles, {
  get(_target, property: keyof LifecycleStyles) {
    const mode = getThemeMode();
    if (mode !== cachedMode) {
      cachedMode = mode;
      cachedStyles = make(staticColors);
    }
    return cachedStyles[property];
  },
});
