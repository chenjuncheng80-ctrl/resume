import { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import GooeyNav from './GooeyNav';

const languages = [
  { label: 'EN', code: 'en' },
  { label: '\u4e2d', code: 'zh' }
];

function LanguageSwitch({ host, nav }) {
  const readTheme = () => nav.classList.contains('is-on-dark') ||
    host.classList.contains('is-on-light') ? 'light' : 'dark';
  const [theme, setTheme] = useState(readTheme);
  const [language, setLanguage] = useState(() => window.CCSI18n.get());
  const light = theme === 'light';

  useLayoutEffect(() => {
    const syncLanguage = ({ detail }) => setLanguage(detail.lang);
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(nav, { attributeFilter: ['class'] });
    observer.observe(host, { attributeFilter: ['class'] });
    document.addEventListener('i18n:change', syncLanguage);
    return () => {
      observer.disconnect();
      document.removeEventListener('i18n:change', syncLanguage);
    };
  }, [host, nav]);

  return (
    <GooeyNav
      items={languages}
      activeIndex={language === 'zh' ? 1 : 0}
      onChange={(_, item) => window.CCSI18n.set(item.code)}
      theme={theme}
      color={light ? '#141414' : '#f1efe9'}
      activeTextColor={light ? '#faf9f6' : '#141414'}
      size="sm"
      frame={false}
      particleCount={6}
      spread={16}
      animationTime={450}
      timeVariance={100}
      gooeyness={0.35}
      wobble={0.2}
      hoverEffect={false}
    />
  );
}

export function enhanceLanguageSwitch() {
  const mount = document.getElementById('languageAnimation');
  if (!mount || !window.CCSI18n) return;
  createRoot(mount).render(<LanguageSwitch host={mount.parentElement} nav={mount.closest('.nav')} />);
}
