import { StyleSheet, Text, View } from '@/components/b2b/rn';

import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

export function AppFooter() {
  const { t, isRTL } = useLanguage();
  const { colors } = useTheme();
  const styles = makeStyles(colors, isRTL);

  return (
    <View style={styles.footer}>
      <Text style={styles.developer}>{t('footer.developer')}</Text>
      <Text style={styles.rights}>{t('footer.rights')}</Text>
    </View>
  );
}

function makeStyles(colors: any, isRTL: boolean) {
  return StyleSheet.create({
    footer: {
      marginTop: 28,
      paddingTop: 16,
      paddingBottom: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
    },
    developer: {
      color: colors.textSoft,
      fontSize: 11,
      lineHeight: 18,
      textAlign: 'center',
      writingDirection: isRTL ? 'rtl' : 'ltr',
      fontWeight: '700',
    },
    rights: {
      color: colors.textMuted,
      fontSize: 10,
      lineHeight: 16,
      textAlign: 'center',
      writingDirection: isRTL ? 'rtl' : 'ltr',
    },
  });
}
