import { Suspense } from "react";
import { ComingSoon } from "@/components/ComingSoon";

// The PIN is only known at request time, so it renders inside a Suspense boundary.
export default function Play({ params }: PageProps<"/[lang]/play/[pin]">) {
  return (
    <Suspense>
      {params.then(({ lang }) => (
        <ComingSoon lang={lang} />
      ))}
    </Suspense>
  );
}
