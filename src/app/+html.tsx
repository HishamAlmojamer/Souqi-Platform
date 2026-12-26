import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { darkTokenCss, lightTokenCss } from '@/theme/tokens';

const criticalCss = `
  :root {
    --font-ar: 'Cairo', system-ui, -apple-system, sans-serif;
    --font-en: 'Inter', system-ui, -apple-system, sans-serif;
    --font-family: var(--font-ar);
  }
  ${lightTokenCss}
  ${darkTokenCss}
  html, body {
    background: var(--color-bg-page);
    color: var(--color-text-primary);
    font-family: var(--font-family);
    margin: 0;
    padding: 0;
  }
  html[dir="rtl"] body { font-family: var(--font-ar); }
  html[dir="ltr"] body { font-family: var(--font-en); }
`;

const themeBootScript = `
  try {
    var savedTheme = localStorage.getItem('safeer.theme.mode.v2');
    if (savedTheme === 'dark') {
      document.documentElement.dataset.theme = 'dark';
      document.documentElement.style.colorScheme = 'dark';
    }
    var savedLanguage = localStorage.getItem('safeer.language.v1');
    if (savedLanguage === 'en' || savedLanguage === 'zh' || savedLanguage === 'fr') {
      document.documentElement.lang = savedLanguage;
      document.documentElement.dir = 'ltr';
      if (document.body) document.body.dir = 'ltr';
    }
  } catch (error) {}
`;

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <ScrollViewStyleReset />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <style dangerouslySetInnerHTML={{ __html: criticalCss }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
