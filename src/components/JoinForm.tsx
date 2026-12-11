"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/get-dictionary";

const NAME_KEY = "kq-name"; // same key as the original app, so saved nicknames carry over

export function JoinForm({ lang, t }: { lang: Locale; t: Dictionary["join"] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const pinRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Browser-only values, so they're filled in after hydration.
    try {
      const saved = JSON.parse(localStorage.getItem(NAME_KEY) ?? "null");
      if (typeof saved === "string" && nameRef.current && !nameRef.current.value) nameRef.current.value = saved;
    } catch {}
    // Old QR links look like /#p123456.
    const m = location.hash.match(/^#p(\d{6})$/);
    if (m && pinRef.current) {
      pinRef.current.value = m[1];
      nameRef.current?.focus();
    }
  }, []);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pin = (pinRef.current?.value ?? "").replace(/\D/g, "");
    const name = (nameRef.current?.value ?? "").trim();
    if (pin.length !== 6) return setError(t.errPin);
    if (!name) return setError(t.errName);
    try {
      localStorage.setItem(NAME_KEY, JSON.stringify(name));
    } catch {}
    router.push(`/${lang}/play/${pin}`);
  }

  return (
    <form className="card" onSubmit={onSubmit} noValidate>
      <h2>{t.title}</h2>
      <label className="l" htmlFor="i-pin">
        {t.pinLabel}
      </label>
      <input
        id="i-pin"
        ref={pinRef}
        inputMode="numeric"
        maxLength={6}
        autoComplete="off"
        placeholder="000000"
        onInput={(e) => {
          e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "");
        }}
        style={{ fontSize: "clamp(28px,6vw,40px)", textAlign: "center", letterSpacing: ".2em", fontWeight: 900 }}
      />
      <label className="l" htmlFor="i-name">
        {t.nameLabel}
      </label>
      <input id="i-name" ref={nameRef} maxLength={16} autoComplete="nickname" placeholder={t.namePlaceholder} />
      <button style={{ width: "100%", marginTop: 20 }}>{t.submit}</button>
      <p className="mute" role="status" style={{ minHeight: "1.5em", margin: "12px 0 0", textAlign: "center" }}>
        {error}
      </p>
    </form>
  );
}
