import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getApiPrefix } from '../backendConfig.js';
import { getT, getStoredLang, setStoredLang } from './translations.js';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(getStoredLang);
  const t = useCallback((key) => getT(lang)(key), [lang]);

  useEffect(() => {
    const API = getApiPrefix();
    fetch(`${API}/settings/language`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        const apiLang = data?.value;
        if (apiLang && ['en', 'nl', 'fr', 'tr'].includes(apiLang)) {
          setLangState(apiLang);
          setStoredLang(apiLang);
        }
      })
      .catch(() => {});
  }, []);

  const setLang = useCallback((newLang) => {
    setStoredLang(newLang);
    setLangState(newLang);
    const API = getApiPrefix();
    fetch(`${API}/settings/language`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: newLang })
    }).catch(() => {});
  }, []);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) return { lang: 'en', setLang: () => {}, t: (k) => k };
  return ctx;
}
