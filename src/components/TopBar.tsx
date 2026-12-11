import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";
import { LanguageSwitch } from "./LanguageSwitch";

export function TopBar({ lang, tag, t }: { lang: Locale; tag: string; t: Dictionary["common"] }) {
  return (
    <div className="top">
      <Link href={`/${lang}`} className="mark" aria-label={t.home}>
        ?
      </Link>
      <div className="row" style={{ justifyContent: "flex-end" }}>
        <span className="tag">{tag}</span>
        <LanguageSwitch lang={lang} label={t.language} />
      </div>
    </div>
  );
}
