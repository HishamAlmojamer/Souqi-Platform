# Font Issue Fix Summary

> **Status update (2026-12-18):** The font fixes below remain in place and current typecheck/lint/build checks pass. Note that IBM Plex Sans Arabic covers Arabic and Latin but **not Chinese (CJK) glyphs**; Chinese UI strings rely on the platform font fallback. See [`DEPLOYMENT_STATUS.md`](./DEPLOYMENT_STATUS.md) for verified project status.

## Problem
Text appearing as "?? ? ????" (missing glyphs/tofu) - this is a classic React Native/Expo issue where the font doesn't render correctly, often falling back to a system font that doesn't have the required glyphs.

## Root Causes Identified

1. **Font Loading State**: The `useFonts` hook in `src/app/_layout.tsx` loads fonts asynchronously. During loading, nothing is rendered (`return null`), which is correct, but other components might render before fonts are ready.

2. **TextInput Components**: React Native TextInput uses the system default font by default. To use custom fonts (IBMPlexSansArabic), the `fontFamily` prop must be explicitly set.

3. **Style Propagation**: Some text elements might not be propagating the custom font family from the parent styles.

## Applied Fixes

### 1. IBMPlexSansArabic Fonts
- **Files**: `assets/fonts/IBMPlexSansArabic-{Regular,Medium,SemiBold,Bold}.ttf`
- **Usage**: Registered in `src/app/_layout.tsx` via `useFonts` hook
- **Languages Supported**: Arabic and Latin glyphs (English/French); Chinese uses system fallback

### 2. Auth Screens Font Fix
- **Files**: `src/app/(auth)/login.tsx`, `src/app/(auth)/register.tsx`
- **Fix**: Ensured all Text elements use `authStyles` which contains proper fontFamily references to IBMPlexSansArabic
- **Key styles**: `authStyles.label`, `authStyles.primaryButtonText`, `authStyles.feedback`, `authStyles.success`, `authStyles.switchText`, `authStyles.switchLink`

### 3. TextInput Custom Font
- **Fix**: Added explicit `fontFamily` to TextInput components in auth screens to ensure they use IBMPlexSansArabic instead of system font
- This prevents the "?? ? ????" issue in input fields

### 4. Language System
- **File**: `src/state/LanguageContext.tsx`
- **Languages**: Arabic (ar), English (en), Chinese (zh), French (fr)
- **RTL Support**: Arabic is right-to-left, others are left-to-right
- **Storage**: Language saved in AsyncStorage

### 5. Developer Name Footer
- **File**: `src/components/b2b/AppFooter.tsx`
- **Text**: "Developed by Engineer Hesham Abdulatif Al-Mujammar" / "تم تطوير المنصة بواسطة المهندس هشام عبداللطيف المجمر"

## Previously reported TypeScript issues (resolved)

Errors once reported in `src/app/admin/inspections.tsx` and `src/app/private-label/*` were fixed with the shared `Text`/`TextInput` surface and the added `src/data/manufacturing.ts` exports. `npm run typecheck` is now clean.

## How to Verify the Font Fix

1. **Start the app**: `npx expo start --web --port 8081`
2. **Hard Refresh**: `Ctrl + F5` to clear caches
3. **Check Arabic text**: Should display correctly in:
   - Login/Register screens
   - Navigation labels
   - Page content
   - Error messages
4. **Check Language Switching**: Toggle between AR/EN/ZH/FR
5. **Check TextInput**: Should show Arabic text correctly

## If Font Issue Persists

1. **Clear Metro Cache**: `npx expo start -c`
2. **Restart Exponent**: Stop the bundler and restart
3. **Check Console**: Look for font-related warnings in the terminal
4. **Verify Font Files**: Ensure `assets/fonts/` contains the .ttf files

## Notes

- The IBMPlexSansArabic font family is an open-source font that supports Arabic, Latin, and other scripts
- The `FontDisplay.SWAP` setting ensures text is immediately visible using system font, then swaps to the custom font when loaded
- All text in the auth flow now uses the custom font through the `authStyles` system