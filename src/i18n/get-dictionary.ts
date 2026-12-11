import "server-only";
import type { Locale } from "./config";
import { fr } from "./dictionaries/fr";

/** French is the source language; other dictionaries must match its shape. */
export type Dictionary = typeof fr;

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  fr: async () => fr,
  en: () => import("./dictionaries/en").then((m) => m.en),
};

export const getDictionary = (locale: Locale) => dictionaries[locale]();
