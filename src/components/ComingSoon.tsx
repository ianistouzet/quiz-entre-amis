import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/get-dictionary";
import { TopBar } from "./TopBar";

/** Temporary page for routes built in later steps of the rebuild. */
export async function ComingSoon({ lang }: { lang: string }) {
  if (!isLocale(lang)) notFound();
  const t = await getDictionary(lang);
  return (
    <main className="wrap">
      <TopBar lang={lang} tag={t.common.brand} t={t.common} />
      <div className="card" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }}>
        <h2>{t.common.comingSoon}</h2>
        <p className="mute">{t.common.comingSoonText}</p>
        <Link className="btn" href={`/${lang}`}>
          {t.common.backHome}
        </Link>
      </div>
    </main>
  );
}
