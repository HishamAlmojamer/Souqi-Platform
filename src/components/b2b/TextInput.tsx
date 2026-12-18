import { forwardRef, useMemo } from 'react';
import { TextInput as RNTextInput, type TextInputProps } from 'react-native';

import { translateString } from '@/i18n/translate';
import { useLanguage } from '@/state/LanguageContext';

/**
 * TextInput wrapper that localizes placeholder/accessibility strings. The
 * built-in RN component is otherwise re-exported untouched from `./rn`.
 */
export const TextInput = forwardRef<RNTextInput, TextInputProps>(function TextInput(
  { placeholder, accessibilityLabel, accessibilityHint, ...rest },
  ref,
) {
  const { language } = useLanguage();

  const localized = useMemo(
    () => ({
      placeholder: placeholder ? translateString(placeholder, language) : placeholder,
      accessibilityLabel: accessibilityLabel ? translateString(accessibilityLabel, language) : accessibilityLabel,
      accessibilityHint: accessibilityHint ? translateString(accessibilityHint, language) : accessibilityHint,
    }),
    [placeholder, accessibilityLabel, accessibilityHint, language],
  );

  return <RNTextInput ref={ref} {...rest} {...localized} />;
});

export default TextInput;
