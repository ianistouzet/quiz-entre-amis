import Link from "next/link";

/** A centred message card, optionally with a link back. */
export function StatusCard({ title, text, href, linkText }: { title: string; text?: string; href?: string; linkText?: string }) {
  return (
    <div className="card" style={{ maxWidth: 560, margin: "40px auto", textAlign: "center" }} role="status">
      <h2>{title}</h2>
      {text && <p className="mute">{text}</p>}
      {href && linkText && (
        <Link className="btn" href={href}>
          {linkText}
        </Link>
      )}
    </div>
  );
}
