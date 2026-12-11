import type { Locale } from "./config";

/** Fills `{name}` placeholders: fmt("{n} players", { n: 3 }). */
export const fmt = (template: string, vars: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

/** 1er, 2e… / 1st, 2nd, 3rd, 4th… */
export function ordinal(n: number, locale: Locale): string {
  if (locale === "fr") return n === 1 ? "1er" : `${n}e`;
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}
