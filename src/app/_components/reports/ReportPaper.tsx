import Image from "next/image";
import { text, type ReportDoc } from "../../_lib/reports/model";

// A report as it will print: the college header, the title and the filters used, the numbers, the tables. The same document is made into the PDF, so this is the preview.
export default function ReportPaper({ doc, preparedBy, generatedAt }: { doc: ReportDoc; preparedBy: string; generatedAt: string }) {
  return (
    <article aria-label={`${doc.title}, preview`} className="mx-auto max-w-5xl rounded-lg border border-[#dfe8df] bg-white px-6 py-7 shadow-[0_8px_28px_rgba(31,42,36,0.08)] sm:px-10">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#123f2b] pb-3">
        <Image src="/certificate/ub-cict-logo-grey.png" alt="College of Information and Communications Technology" width={637} height={342} className="h-auto w-44" />
        <div className="text-right">
          <p className="text-sm font-bold tracking-wide text-[#123f2b]">UNIVERSITY OF BATANGAS</p>
          <p className="text-xs text-[#203028]">College of Information and Communications Technology</p>
          <p className="text-[11px] text-[#7b877f]">Project Pulse · Capstone Management System</p>
        </div>
      </header>

      <h2 className="mt-4 text-xl font-bold text-[#123f2b]">{doc.title}</h2>
      <p className="text-sm text-[#59645d]">{doc.subtitle}</p>
      {doc.filters.length > 0 && <p className="mt-1 text-xs text-[#7b877f]">{doc.filters.join("  ·  ")}</p>}

      {doc.sections.map((section, i) => (
        <section key={i} className="mt-5">
          {section.heading && <h3 className="text-sm font-bold text-[#123f2b]">{section.heading}</h3>}
          {section.note && <p className="mt-0.5 text-xs italic text-[#59645d]">{section.note}</p>}

          {section.stats && section.stats.length > 0 && (
            <dl className="mt-2 grid grid-cols-2 divide-x divide-y divide-[#dfe8df] overflow-hidden rounded-lg border border-[#dfe8df] sm:grid-cols-4 lg:grid-flow-col lg:auto-cols-fr lg:divide-y-0">
              {section.stats.map((stat) => (
                <div key={stat.label} className="px-3 py-2.5 text-center">
                  <dd className="text-lg font-bold text-[#123f2b]">{stat.value}</dd>
                  <dt className="text-[11px] text-[#59645d]">{stat.label}</dt>
                </div>
              ))}
            </dl>
          )}

          {(section.tables ?? []).map((t, j) => (
            <div key={j} className="mt-2">
              {t.caption && <p className="mb-1 text-xs font-semibold text-[#203028]">{t.caption}</p>}
              {t.rows.length === 0 ? (
                <p className="py-2 text-xs italic text-[#7b877f]">{t.emptyText ?? "Nothing to show."}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr>
                        {t.columns.map((c, k) => (
                          <th key={k} className={`border border-[#d5dfd3] bg-[#e6f2e0] px-2 py-1.5 font-semibold text-[#123f2b] ${c.align === "center" ? "text-center" : c.align === "right" ? "text-right" : ""}`}>
                            {c.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {t.rows.map((row, r) => (
                        <tr key={r} className={r % 2 === 1 ? "bg-[#f8fbf7]" : ""}>
                          {t.columns.map((c, k) => (
                            <td key={k} className={`whitespace-pre-line border border-[#d5dfd3] px-2 py-1.5 align-top text-[#203028] ${k === 0 ? "font-semibold" : ""} ${c.align === "center" ? "text-center" : c.align === "right" ? "text-right" : ""}`}>
                              {text(row[k])}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </section>
      ))}

      <footer className="mt-6 border-t border-[#edf2ec] pt-2 text-[11px] text-[#7b877f]">
        Prepared by {preparedBy} · Generated {generatedAt} · A report number is added to the printed copy
      </footer>
    </article>
  );
}
