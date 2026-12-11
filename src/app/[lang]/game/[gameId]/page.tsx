import { PlayerGame } from "@/components/player/PlayerGame";
import { withParams } from "@/i18n/page";

export default function GamePage({ params }: PageProps<"/[lang]/game/[gameId]">) {
  return withParams(params, ({ lang, t, params }) => (
    <PlayerGame lang={lang} gameId={params.gameId} t={{ player: t.player, live: t.live, common: t.common }} />
  ));
}
