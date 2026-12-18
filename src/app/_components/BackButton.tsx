import Link from "next/link";

// The back control everywhere in the system: just an arrow. The words ("All reports", "Back to Defenses") are the tooltip and what a screen reader says.
const ARROW = (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M15 5 8 12l7 7" />
  </svg>
);

const STYLE =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#dfe8df] bg-white text-[#123f2b] transition hover:bg-[#edf9e9] disabled:opacity-50";

export default function BackButton({ href, onClick, label, disabled, className = "" }: { href?: string; onClick?: () => void; label: string; disabled?: boolean; className?: string }) {
  if (href) {
    return (
      <Link href={href} aria-label={label} title={label} className={`${STYLE} ${className}`}>
        {ARROW}
      </Link>
    );
  }

  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className={`${STYLE} ${className}`}>
      {ARROW}
    </button>
  );
}
