import { useMemo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { Text } from '@/components/b2b/rn';
import { radii, spacing, type ThemeColors } from '../palette';
import { fonts } from '../typography';
import { useLanguage } from '@/state/LanguageContext';
import { useTheme } from '@/state/ThemeContext';

export type TableColumn<T> = {
  key: string;
  header: string;
  width?: number;
  align?: 'start' | 'center' | 'end';
  render: (row: T, index: number) => ReactNode;
};

export type TableProps<T> = {
  columns: readonly TableColumn<T>[];
  data: readonly T[];
  rowKey: (row: T, index: number) => string;
  emptyMessage?: string;
  style?: StyleProp<ViewStyle>;
};

/** Compact data table with aligned, overridable cells and RTL-aware headers. */
export function Table<T>({ columns, data, rowKey, emptyMessage, style }: TableProps<T>) {
  const { colors } = useTheme();
  const { isRTL } = useLanguage();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const alignment = (align: TableColumn<T>['align']): TextStyle['textAlign'] => {
    if (align === 'center') return 'center';
    if (align === 'end') return isRTL ? 'left' : 'right';
    return isRTL ? 'right' : 'left';
  };

  return (
    <View style={[styles.table, style]}>
      <ScrollView horizontal showsHorizontalScrollIndicator bounces={false}>
        <View style={styles.inner}>
          <View accessible accessibilityRole="header" style={styles.head}>
            {columns.map((column) => (
              <View key={column.key} style={[styles.headCell, column.width ? { width: column.width, flex: 0 } : undefined]}>
                <Text style={[styles.headText, { textAlign: alignment(column.align) }]}>{column.header}</Text>
              </View>
            ))}
          </View>
          {data.length === 0 && emptyMessage ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{emptyMessage}</Text>
            </View>
          ) : (
            data.map((row, index) => (
              <View key={rowKey(row, index)} style={[styles.row, index % 2 === 1 && styles.rowAlt]}>
                {columns.map((column) => (
                  <View key={column.key} style={[styles.cell, column.width ? { width: column.width, flex: 0 } : undefined]}>
                    {column.render(row, index)}
                  </View>
                ))}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function makeStyles(colors: ThemeColors) {
  return StyleSheet.create({
    table: {
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.cardBg,
      overflow: 'hidden',
    },
    inner: { minWidth: 480 },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 40,
      backgroundColor: colors.section,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headCell: { flex: 1, paddingHorizontal: spacing.md, justifyContent: 'center' },
    headText: { fontFamily: fonts.semiBold, fontSize: 11, color: colors.textSecondary, writingDirection: 'rtl' },
    row: { flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border },
    rowAlt: { backgroundColor: colors.page },
    cell: { flex: 1, paddingHorizontal: spacing.md, justifyContent: 'center' },
    empty: { padding: spacing.xl, alignItems: 'center' },
    emptyText: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, writingDirection: 'rtl' },
  });
}
