import { useMemo } from 'react';
import { Text as RNText, StyleSheet, type TextProps, type TextStyle } from 'react-native';

import { resolveFontFamily } from './typography';
import { translateChildren } from '@/i18n/translate';
import { useLanguage } from '@/state/LanguageContext';

type DirectionalTextStyle = TextStyle & { textAlign?: TextStyle['textAlign']; writingDirection?: 'rtl' | 'ltr' };

/**
 * Drop-in replacement for react-native's <Text> that translates Arabic UI
 * strings through the generated dictionary and keeps text alignment aligned
 * with the active language direction.
 */
export function Text({ children, style, ...rest }: TextProps) {
  const { language, isRTL } = useLanguage();
  const translated = useMemo(() => translateChildren(children, language), [children, language]);
  const flattened = StyleSheet.flatten(style) as DirectionalTextStyle | undefined;

  const directionalStyle = useMemo<DirectionalTextStyle>(() => {
    const align = flattened?.textAlign;
    const override: DirectionalTextStyle = {
      writingDirection: isRTL ? 'rtl' : 'ltr',
    };
    if (!align || align === 'auto' || align === 'right' || align === 'left') {
      override.textAlign = isRTL ? 'right' : 'left';
    }
    const fontFamily = resolveFontFamily(flattened?.fontFamily, language);
    if (fontFamily) override.fontFamily = fontFamily;
    return override;
  }, [flattened?.fontFamily, flattened?.textAlign, isRTL, language]);

  return (
    <RNText {...rest} style={[style, directionalStyle]}>
      {translated}
    </RNText>
  );
}

export default Text;
