import assert from 'node:assert/strict';
import test from 'node:test';

import { meetsWcag } from './contrast';
import { minTouchTarget, radii, spacing, shadowsFor } from './design';
import { themeTokens } from './tokens';

test('canonical light palette matches the brand specification', () => {
  const light = themeTokens.light;

  assert.equal(light.page, '#F7F6F2');
  assert.equal(light.border, '#EAE7DF');
  assert.equal(light.textPrimary, '#202020');
  assert.equal(light.textHeading, '#171717');
  assert.equal(light.sidebarBg, '#171717');
  assert.equal(light.accent, '#A47D2E');
  assert.equal(light.success, '#25865A');
  assert.equal(light.warning, '#D99A35');
  assert.equal(light.danger, '#C64D4D');
});

test('light and dark semantic color pairs meet WCAG AA', () => {
  for (const mode of ['light', 'dark'] as const) {
    const t = themeTokens[mode];
    const pairs = [
      { label: 'primary text on page', fg: t.textPrimary, bg: t.page },
      { label: 'heading on card', fg: t.textHeading, bg: t.card },
      { label: 'accent on card (large text)', fg: t.accent, bg: t.card, large: true },
      { label: 'accent contrast on accent', fg: t.accentContrast, bg: t.accent },
      { label: 'success on success background', fg: t.successText, bg: t.successBg },
      { label: 'warning on warning background', fg: t.warningText, bg: t.warningBg },
      { label: 'danger on danger background', fg: t.dangerText, bg: t.dangerBg },
      { label: 'sidebar text on sidebar', fg: t.sidebarText, bg: t.sidebarBg },
    ];

    for (const pair of pairs) {
      assert.ok(
        meetsWcag(pair.fg, pair.bg, 'AA', pair.large ?? false),
        `${mode}: ${pair.label} (${pair.fg} on ${pair.bg}) must meet WCAG AA`,
      );
    }
  }
});

test('design primitives expose a 4px grid and accessible touch targets', () => {
  assert.equal(spacing.xs, 4);
  assert.equal(spacing.sm, 8);
  assert.equal(spacing.md, 12);
  assert.equal(spacing.lg, 16);
  assert.equal(spacing.xl, 24);
  assert.equal(minTouchTarget, 44);
  assert.ok(radii.md >= 8);
  assert.equal(radii.pill, 999);

  const lightShadows = shadowsFor(themeTokens.light);
  const darkShadows = shadowsFor(themeTokens.dark);
  assert.equal(lightShadows.soft.shadowColor, themeTokens.light.textHeading);
  assert.equal(darkShadows.soft.shadowColor, themeTokens.dark.textHeading);
});
