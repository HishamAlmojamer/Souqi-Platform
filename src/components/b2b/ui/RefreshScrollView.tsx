import { type ComponentProps } from 'react';
import { RefreshControl } from 'react-native';

import { ScrollView } from '@/components/b2b/rn';
import { haptic } from '../haptics';
import { useTheme } from '@/state/ThemeContext';

type ScrollViewProps = ComponentProps<typeof ScrollView>;

export type RefreshScrollViewProps = Omit<ScrollViewProps, 'refreshControl'> & {
  refreshing: boolean;
  onRefresh: () => void;
  refreshLabel?: string;
};

/**
 * Themed pull-to-refresh for list screens. Uses the shared accent color and a
 * light haptic so the gesture feels consistent with button interactions.
 */
export function RefreshScrollView({
  refreshing,
  onRefresh,
  refreshLabel = 'جارٍ التحديث…',
  ...rest
}: RefreshScrollViewProps) {
  const { colors } = useTheme();

  return (
    <ScrollView
      {...rest}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            haptic('light');
            onRefresh();
          }}
          tintColor={colors.accent}
          colors={[colors.accent]}
          progressBackgroundColor={colors.cardBg}
          title={refreshLabel}
          titleColor={colors.textSecondary}
        />
      }
    />
  );
}
