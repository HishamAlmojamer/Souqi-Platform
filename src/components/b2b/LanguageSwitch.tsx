import { StyleSheet, Text, View } from '@/components/b2b/rn';

import { MotionPressable } from './motion';
import { radii, spacing } from './palette';
import { fonts } from './typography';
import { useLanguage, type AppLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

const LANGUAGE_ORDER: AppLanguage[] = ['ar', 'en', 'zh', 'fr'];

type LanguageSwitchProps = {
  /** Compact mode cycles through languages instead of listing them all. */
  compact?: boolean;
};

/**
 * Language selector used by the shared header and the auth layout. Labels are
 * always shown in their native form (العربية / English / 中文 / Français).
 */
export function LanguageSwitch({ compact = false }: LanguageSwitchProps) {
  const { language, setLanguage, languageLabel, isRTL } = useLanguage();
  const { colors } = useTheme();

  if (compact) {
    const next = LANGUAGE_ORDER[(LANGUAGE_ORDER.indexOf(language) + 1) % LANGUAGE_ORDER.length];
    return (
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={`${languageLabel(language)} → ${languageLabel(next)}`}
        accessibilityHint="Switch application language"
        onPress={() => void setLanguage(next)}
        style={[styles.compact, { borderColor: colors.border, backgroundColor: colors.surface }]}
        pressedStyle={{ backgroundColor: colors.surfaceAlt }}
        hoverStyle={{ backgroundColor: colors.surfaceAlt }}
      >
        <Text style={[styles.compactText, { color: colors.textSoft }]}>{languageLabel(language)}</Text>
        <Text style={[styles.chevron, { color: colors.textMuted }]}>⌄</Text>
      </MotionPressable>
    );
  }

  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.group, { borderColor: colors.border, backgroundColor: colors.surface, flexDirection: isRTL ? 'row-reverse' : 'row' }]}
    >
      {LANGUAGE_ORDER.map((lang) => {
        const active = lang === language;
        return (
          <MotionPressable
            key={lang}
            accessibilityRole="radio"
            accessibilityLabel={languageLabel(lang)}
            accessibilityState={{ selected: active }}
            onPress={() => void setLanguage(lang)}
            style={[styles.option, active && { backgroundColor: colors.accentSoft }]}
            pressedStyle={{ backgroundColor: colors.surfaceAlt }}
            hoverStyle={{ backgroundColor: colors.surfaceAlt }}
          >
            <Text
              style={[
                styles.optionText,
                { color: active ? colors.accentDark : colors.textMuted },
                active && styles.optionTextActive,
              ]}
            >
              {languageLabel(lang)}
            </Text>
          </MotionPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    borderWidth: 1,
    borderRadius: radii.sm,
    overflow: 'hidden',
  },
  option: {
    minHeight: 34,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
  },
  optionTextActive: {
    fontFamily: fonts.semiBold,
  },
  compact: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radii.sm,
  },
  compactText: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
  },
  chevron: {
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
  },
});
