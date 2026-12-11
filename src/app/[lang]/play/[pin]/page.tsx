import { JoinForm } from "@/components/JoinForm";
import { TopBar } from "@/components/TopBar";
import { withParams } from "@/i18n/page";

/** Where the lobby's QR code points: the join form with the PIN filled in. */
export default function PlayPage({ params }: PageProps<"/[lang]/play/[pin]">) {
  return withParams(params, ({ lang, t, params }) => (
    <main className="wrap" style={{ maxWidth: 520 }}>
      <TopBar lang={lang} tag={t.common.brand} t={t.common} />
      <JoinForm lang={lang} t={t.join} initialPin={/^\d{6}$/.test(params.pin) ? params.pin : undefined} />
    </main>
  ));
}
