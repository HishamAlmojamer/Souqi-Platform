import { forwardRef, useMemo } from 'react';
import { StyleSheet, TextInput as RNTextInput, type TextInputProps, type TextStyle } from 'react-native';

import { resolveFontFamily } from './typography';
import { translateString } from '@/i18n/translate';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

/**
 * TextInput wrapper that localizes placeholder/accessibility strings, applies
 * the tokenized placeholder color, and swaps Cairo/Inter with the UI language.
 */
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { placeholder, accessibilityLabel, accessibilityHint, style, ...rest },
  ref,
) {
  const { language, isRTL } = useLanguage();
  const { colors } = useTheme();

  const localized = useMemo(
    () => ({
      placeholder: placeholder ? translateString(placeholder, language) : placeholder,
      accessibilityLabel: accessibilityLabel ? translateString(accessibilityLabel, language) : accessibilityLabel,
      accessibilityHint: accessibilityHint ? translateString(accessibilityHint, language) : accessibilityHint,
    }),
    [placeholder, accessibilityLabel, accessibilityHint, language],
  );

  const flattened = StyleSheet.flatten(style) as TextStyle | undefined;
  const directionalStyle = useMemo<TextStyle>(() => {
    const override: TextStyle = {
      writingDirection: isRTL ? 'rtl' : 'ltr',
    } as TextStyle;
    const align = flattened?.textAlign;
    if (!align || align === 'auto' || align === 'right' || align === 'left') {
      override.textAlign = isRTL ? 'right' : 'left';
    }
    const fontFamily = resolveFontFamily(flattened?.fontFamily, language);
    if (fontFamily) override.fontFamily = fontFamily;
    return override;
  }, [flattened?.fontFamily, flattened?.textAlign, isRTL, language]);

  return (
    <RNTextInput
      ref={ref}
      {...rest}
      {...localized}
      style={[style, directionalStyle]}
      placeholderTextColor={colors.textDisabled}
    />
  );
});

export default TextInput;
