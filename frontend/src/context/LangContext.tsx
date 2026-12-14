import React, { createContext, useContext, useState } from 'react';
import { en, type TranslationDict } from '../i18n/en';
import { te } from '../i18n/te';

type LangCode = 'en' | 'te';

interface LangContextValue {
  lang: LangCode;
  t: TranslationDict;
  toggleLang: () => void;
  setLang: (l: LangCode) => void;
}

const LangContext = createContext<LangContextValue | undefined>(undefined);

export function LangProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(() =>
    localStorage.getItem('agrismart_lang') === 'te' ? 'te' : 'en'
  );

  const setLang = (l: LangCode) => {
    setLangState(l);
    localStorage.setItem('agrismart_lang', l);
  };

  const toggleLang = () => setLang(lang === 'en' ? 'te' : 'en');

  return (
    <LangContext.Provider value={{ lang, t: lang === 'te' ? te : en, toggleLang, setLang }}>
      {children}
    </LangContext.Provider>
  );
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside LangProvider');
  return ctx;
}
