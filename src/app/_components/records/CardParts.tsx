import type { ReactNode } from "react";

// The parts of a record card (a final output, a certificate, a removed student), so every card reads the same way: the title and the buttons on top, then a thin line and
// small labelled fields (label in small capitals, value in bold) instead of sentences.

/** The heading of a section inside a team's record: bold, with a line under it so the sections are clearly apart. */
export function SectionHeading({ children }: { children: ReactNode }) {
  return <h4 className="mb-3 border-b border-[#dfe8df] pb-2 text-sm font-bold text-[#123f2b]">{children}</h4>;
}

/** The row of labelled fields under the title of a card. */
export function Fields({ children }: { children: ReactNode }) {
  return <dl className="mt-3 grid gap-x-6 gap-y-3 border-t border-[#edf2ec] pt-3 sm:grid-cols-3">{children}</dl>;
}

/** One labelled field. `wide` makes it take the whole row. */
export function Field({ label, children, wide = false }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-3" : ""}>
      <dt className="text-[10px] font-bold uppercase tracking-wide text-[#7b877f]">{label}</dt>
      <dd className="mt-1 text-xs font-semibold leading-5 text-[#203028]">{children}</dd>
    </div>
  );
}
