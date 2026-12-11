import { HostGame } from "@/components/host/HostGame";
import { withParams } from "@/i18n/page";

export default function HostPage({ params }: PageProps<"/[lang]/host/[gameId]">) {
  return withParams(params, ({ lang, t, params }) => (
    <HostGame lang={lang} gameId={params.gameId} t={{ host: t.host, live: t.live, common: t.common }} />
  ));
}
