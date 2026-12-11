import { notFound } from "next/navigation";
import { Suspense } from "react";
import { isLocale, type Locale } from "./config";
import { type Dictionary, getDictionary } from "./get-dictionary";

/**
 * For pages whose params are only known at request time (game ids, PINs):
 * resolves params and the dictionary inside a Suspense boundary, as Cache
 * Components requires, and 404s on unknown languages.
 */
export function withParams<P extends { lang: string }>(
  params: Promise<P>,
  render: (args: { lang: Locale; t: Dictionary; params: P }) => React.ReactNode,
) {
  return (
    <Suspense>
      <Resolve params={params} render={render} />
    </Suspense>
  );
}

async function Resolve<P extends { lang: string }>({
  params,
  render,
}: {
  params: Promise<P>;
  render: (args: { lang: Locale; t: Dictionary; params: P }) => React.ReactNode;
}) {
  const p = await params;
  if (!isLocale(p.lang)) notFound();
  return render({ lang: p.lang, t: await getDictionary(p.lang), params: p });
}
