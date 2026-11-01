// Site language: UK English (default) or Vietnamese, switched by the EN/VN button in the header.
//
// Every user-visible string is written as a pair next to where it is used: tr('Catalogue', 'Danh mục').
// The active language is a module variable so plain helpers (labels, number and price
// formatters in motoData.js) can read it without a hook. Switching the language remounts the
// whole page tree (see LanguageProvider), so every component renders again in the new language;
// filters, the comparison and the chat survive because they live in the URL / sessionStorage.
import { createContext, createElement, Fragment, useContext, useEffect, useState } from 'react';

const STORAGE_KEY = 'elarus.lang';
export const LANGS = ['en', 'vi'];

function initialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (LANGS.includes(saved)) return saved;
  } catch {
    // storage blocked: fall back to the default
  }
  return 'en';
}

let current = initialLang();

/** 'en' | 'vi' */
export const getLang = () => current;

/** the string for the active language */
export const tr = (en, vi) => (current === 'vi' ? vi : en);

/** locale for Intl number/date formatting */
export const locale = () => (current === 'vi' ? 'vi-VN' : 'en-GB');

const LangContext = createContext({ lang: current, setLang: (_next) => {} });

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(current);

  const setLang = (next) => {
    if (!LANGS.includes(next) || next === current) return;
    current = next; // set before the re-render so tr() already returns the new language
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // not remembered across visits; the switch still works for this page view
    }
    setLangState(next);
  };

  useEffect(() => {
    document.documentElement.lang = lang === 'vi' ? 'vi' : 'en-GB';
  }, [lang]);

  // the key remounts the subtree so components without a hook still pick up the new language
  return createElement(
    LangContext.Provider,
    { value: { lang, setLang } },
    createElement(Fragment, { key: lang }, children)
  );
}

export const useLang = () => useContext(LangContext);
