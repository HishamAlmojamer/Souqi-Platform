/** Minimal WCAG contrast helpers used by the style guide and tests. */

export function hexToRgb(hex: string): [number, number, number] | null {
  const value = hex.trim().replace(/^#/, '');
  const full = value.length === 3
    ? value.split('').map((char) => char + char).join('')
    : value;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function channelLuminance(value: number): number {
  const normalized = value / 255;
  return normalized <= 0.03928
    ? normalized / 12.92
    : Math.pow((normalized + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return 0.2126 * channelLuminance(rgb[0]) + 0.7152 * channelLuminance(rgb[1]) + 0.0722 * channelLuminance(rgb[2]);
}

export function contrastRatio(a: string, b: string): number {
  const first = relativeLuminance(a);
  const second = relativeLuminance(b);
  const lighter = Math.max(first, second);
  const darker = Math.min(first, second);
  return (lighter + 0.05) / (darker + 0.05);
}

export type WcagLevel = 'AA' | 'AAA';

export function meetsWcag(foreground: string, background: string, level: WcagLevel = 'AA', largeText = false): boolean {
  const ratio = contrastRatio(foreground, background);
  if (level === 'AAA') return ratio >= (largeText ? 4.5 : 7);
  return ratio >= (largeText ? 3 : 4.5);
}

/** Report used by the in-app style guide. */
export function contrastReport(pairs: { label: string; foreground: string; background: string; largeText?: boolean }[]) {
  return pairs.map((pair) => {
    const ratio = contrastRatio(pair.foreground, pair.background);
    return {
      ...pair,
      ratio,
      passAA: meetsWcag(pair.foreground, pair.background, 'AA', pair.largeText),
    };
  });
}
