// The Dean's printable reports share ONE neutral document: a report builder (build.ts) turns the system's own lists into it, and the same document is drawn on the
// screen (ReportPaper), made into a PDF (pdf.ts) and saved as CSV. So what the Dean reads on the screen is exactly what is printed.

export type DeanReportKey = "program-status" | "group-directory" | "defense-schedule" | "defense-results" | "workload";
export type SecretaryReportKey = "team-master" | "defense-panel-record" | "registrar-results" | "completion-list";
export type ReportKey = DeanReportKey | SecretaryReportKey;

export type Cell = string | number | null | undefined;

export type Column = { label: string; width?: number | "*"; align?: "left" | "center" | "right" };

export type ReportTable = {
  caption?: string;
  columns: Column[];
  rows: Cell[][];
  // Shown instead of the table when there is no row.
  emptyText?: string;
};

export type ReportSection = {
  heading?: string;
  note?: string;
  stats?: { label: string; value: string | number }[];
  tables?: ReportTable[];
};

export type ReportDoc = {
  key: ReportKey;
  title: string;
  subtitle: string;
  orientation: "portrait" | "landscape";
  // The filters that were used, in words ("Term: 2026-2027 · 1st Semester"), printed under the title.
  filters: string[];
  sections: ReportSection[];
};

export const text = (cell: Cell) => (cell === null || cell === undefined ? "" : String(cell));

// The report as a CSV (every table one after the other, a blank line between): for people who want to work with it in Excel.
export function docToCsv(doc: ReportDoc): string {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const line = (cells: string[]) => cells.map(quote).join(",");
  const out: string[] = [line([doc.title]), line([doc.subtitle]), ...(doc.filters.length ? [line([`Filters: ${doc.filters.join("; ")}`])] : []), ""];

  for (const section of doc.sections) {
    if (section.heading) out.push(line([section.heading]));
    if (section.stats?.length) out.push(...section.stats.map((s) => line([s.label, String(s.value)])), "");

    for (const table of section.tables ?? []) {
      if (table.caption) out.push(line([table.caption]));
      out.push(line(table.columns.map((c) => c.label)));
      out.push(...table.rows.map((row) => line(row.map((cell) => text(cell).replace(/\s*\n\s*/g, " | ")))));
      out.push("");
    }
  }

  return out.join("\r\n");
}
