"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Lang } from "./i18n";

const LangCtx = createContext<Lang>("vi");

/** Current site language for client components (set once by the [lang] layout). */
export function LangProvider({ lang, children }: { lang: Lang; children: ReactNode }) {
  return <LangCtx.Provider value={lang}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
