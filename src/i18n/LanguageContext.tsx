"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import { translatePhrase } from "./phrases";
import { translations, type Language, type TranslationKeys } from "./translations";

const STORAGE_KEY = "mwalimu-lang";
const CHANGE_EVENT = "mwalimu-lang-change";

function readLanguage(): Language {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === "en" || saved === "fr" ? saved : "fr";
}

function subscribe(onStoreChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onStoreChange);
  window.addEventListener("storage", onStoreChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onStoreChange);
    window.removeEventListener("storage", onStoreChange);
  };
}

const LanguageContext = createContext<{
  lang: Language;
  setLang: (lang: Language) => void;
  t: TranslationKeys;
  /** Inline pair for short labels: `tr('Enregistrer', 'Save')`. */
  tr: (fr: string, en: string) => string;
  /** Looks a fixed French or English phrase up in the shared table. */
  tx: (text: string) => string;
}>({
  lang: "fr",
  setLang: () => {},
  t: translations.fr,
  tr: (fr) => fr,
  tx: (text) => text,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const lang = useSyncExternalStore(subscribe, readLanguage, () => "fr" as const);
  const setLang = useCallback((next: Language) => {
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.lang = next;
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  const tr = useCallback((fr: string, en: string) => (lang === "fr" ? fr : en), [lang]);

  const tx = useCallback((text: string) => translatePhrase(text, lang), [lang]);

  return <LanguageContext.Provider value={{ lang, setLang, t: translations[lang], tr, tx }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}
