import { loadPdfMake } from "../manuscriptExport/pdf";
import { saveBlob, safeFileName } from "../manuscriptExport";
import { docToCsv, text, type ReportDoc, type ReportTable } from "./model";

// A report as a PDF to print: Letter, a header with the college logo, the title and the filters used, the numbers and tables, and a footer on every page with who
// prepared it, when, its reference number and the page. Made in the browser with the same pdfmake the other exports use (nothing is sent to the server).

const LOGO_URL = "/certificate/ub-cict-logo-grey.png";
const LOGO_RATIO = 342 / 637;
const GREEN = "#123f2b";
const LINE = "#d5dfd3";

export type PrintMeta = {
  // The reference number of this copy (R-2026-0042); null when the server could not give one.
  number: string | null;
  preparedBy: string;
  generatedAt: string;
  // A line for the Dean to sign, only when he asked for it.
  signature: boolean;
};

async function dataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("The logo could not be read."));
    reader.readAsDataURL(blob);
  });
}

type Node = Record<string, unknown>;

// The slow part of a first PDF is downloading: the PDF library (about 800 KB) and the two fonts (about 640 KB). They are fetched in the background as soon as a report page
// opens and kept, so pressing Print only has to draw the pages. Calling it again returns the same work.
const FONT_FILES = ["Arimo_400Regular.ttf", "Arimo_700Bold.ttf"];
let warm: Promise<{ pdfMake: Awaited<ReturnType<typeof loadPdfMake>>; logo: string | null }> | null = null;

export function warmReportPdf() {
  warm ??= (async () => {
    const [pdfMake, logo] = await Promise.all([
      loadPdfMake(),
      dataUrl(LOGO_URL).catch(() => null),
      // Only for the browser to keep them: the PDF library asks for the same addresses a moment later.
      ...FONT_FILES.map((file) => fetch(`/fonts/export/${file}`).then((r) => r.arrayBuffer()).catch(() => null)),
    ]);

    return { pdfMake, logo };
  })().catch((err) => {
    warm = null;
    throw err;
  });

  return warm;
}

function tableNode(t: ReportTable, small: boolean): Node {
  if (t.rows.length === 0) return { text: t.emptyText ?? "Nothing to show.", color: "#7b877f", fontSize: 9, margin: [0, 2, 0, 8] };

  const size = small ? 7.5 : 8.5;
  const head = t.columns.map((c) => ({ text: c.label, bold: true, fontSize: size, fillColor: "#e6f2e0", color: GREEN, alignment: c.align ?? "left" }));
  const body = t.rows.map((row, r) =>
    t.columns.map((c, i) => ({ text: text(row[i]), fontSize: size, bold: i === 0, alignment: c.align ?? "left", fillColor: r % 2 === 1 ? "#f8fbf7" : undefined })),
  );

  return {
    table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths: t.columns.map((c) => c.width ?? "*"), body: [head, ...body] },
    layout: { hLineColor: () => LINE, vLineColor: () => LINE, hLineWidth: () => 0.5, vLineWidth: () => 0.5, paddingTop: () => 3, paddingBottom: () => 3, paddingLeft: () => 4, paddingRight: () => 4 },
    margin: [0, 2, 0, 10],
  };
}

export async function buildReportPdf(doc: ReportDoc, meta: PrintMeta) {
  const { pdfMake, logo } = await warmReportPdf();
  const landscape = doc.orientation === "landscape";
  const content: Node[] = [];

  content.push({
    columns: [
      logo ? { image: logo, width: 150, height: 150 * LOGO_RATIO } : { text: "" },
      {
        stack: [
          { text: "UNIVERSITY OF BATANGAS", bold: true, fontSize: 11, color: GREEN },
          { text: "College of Information and Communications Technology", fontSize: 9 },
          { text: "Project Pulse · Capstone Management System", fontSize: 8, color: "#7b877f" },
        ],
        alignment: "right",
        margin: [0, 6, 0, 0],
      },
    ],
  });
  content.push({ canvas: [{ type: "line", x1: 0, y1: 0, x2: landscape ? 720 : 540, y2: 0, lineWidth: 1, lineColor: GREEN }], margin: [0, 8, 0, 10] });
  content.push({ text: doc.title, bold: true, fontSize: 16, color: GREEN });
  content.push({ text: doc.subtitle, fontSize: 10, color: "#59645d", margin: [0, 1, 0, 3] });
  if (doc.filters.length) content.push({ text: doc.filters.join("  ·  "), fontSize: 8.5, color: "#7b877f", margin: [0, 0, 0, 10] });

  for (const section of doc.sections) {
    if (section.heading) content.push({ text: section.heading, bold: true, fontSize: 11.5, color: GREEN, margin: [0, 8, 0, 2], keepWithNext: true });
    if (section.note) content.push({ text: section.note, fontSize: 8.5, color: "#59645d", margin: [0, 0, 0, 4], keepWithNext: true });

    if (section.stats?.length) {
      content.push({
        table: {
          widths: section.stats.map(() => "*"),
          body: [section.stats.map((s) => ({ stack: [{ text: String(s.value), bold: true, fontSize: 15, color: GREEN }, { text: s.label, fontSize: 8, color: "#59645d" }], alignment: "center", margin: [0, 4, 0, 4] }))],
        },
        layout: { hLineColor: () => LINE, vLineColor: () => LINE, hLineWidth: () => 0.5, vLineWidth: () => 0.5 },
        margin: [0, 2, 0, 10],
      });
    }

    for (const t of section.tables ?? []) {
      if (t.caption) content.push({ text: t.caption, bold: true, fontSize: 9.5, margin: [0, 4, 0, 2], keepWithNext: true });
      content.push(tableNode(t, landscape && t.columns.length >= 8));
    }
  }

  if (meta.signature) {
    content.push({ text: "Noted by:", fontSize: 9, margin: [0, 34, 0, 0], unbreakable: true });
    content.push({ canvas: [{ type: "line", x1: 0, y1: 0, x2: 210, y2: 0, lineWidth: 0.7 }], margin: [0, 26, 0, 2] });
    content.push({ text: "Dean", fontSize: 9 });
  }

  const definition = {
    info: { title: `${doc.title}${meta.number ? ` (${meta.number})` : ""}`, author: meta.preparedBy, creator: "Project Pulse" },
    pageSize: "LETTER",
    pageOrientation: doc.orientation,
    pageMargins: [36, 34, 36, 46],
    defaultStyle: { font: "Arimo", fontSize: 10 },
    header: (page: number) => (page > 1 ? { text: `${doc.title}${meta.number ? `  ·  ${meta.number}` : ""}`, fontSize: 8, color: "#808080", margin: [36, 16, 36, 0] } : null),
    footer: (page: number, pages: number) => ({
      columns: [
        { text: `Prepared by ${meta.preparedBy}  ·  Generated ${meta.generatedAt}${meta.number ? `  ·  Report No. ${meta.number}` : ""}`, fontSize: 7.5, color: "#808080" },
        { text: `Page ${page} of ${pages}`, alignment: "right", fontSize: 8, color: "#808080" },
      ],
      margin: [36, 0, 36, 0],
    }),
    content,
  };

  return pdfMake.createPdf(definition);
}

export async function downloadReportPdf(doc: ReportDoc, meta: PrintMeta) {
  const pdf = await buildReportPdf(doc, meta);
  const name = safeFileName(`${meta.number ? `${meta.number} ` : ""}${doc.title}`);

  saveBlob(await pdf.getBlob(), `${name}.pdf`);
}

// The report opens in a NEW TAB (the browser's own PDF viewer has Print and Save): the tab is opened by the click, then given the file. Where a tab cannot be opened it is saved.
export async function openReportPdf(doc: ReportDoc, meta: PrintMeta, tab: Window | null) {
  const pdf = await buildReportPdf(doc, meta);
  const blob = await pdf.getBlob();

  if (tab) tab.location.href = URL.createObjectURL(blob);
  else saveBlob(blob, `${safeFileName(`${meta.number ? `${meta.number} ` : ""}${doc.title}`)}.pdf`);
}

export function downloadReportCsv(doc: ReportDoc, number: string | null) {
  // The byte order mark lets Excel read the accents and the dashes correctly.
  saveBlob(new Blob(["﻿", docToCsv(doc)], { type: "text/csv;charset=utf-8" }), `${safeFileName(`${number ? `${number} ` : ""}${doc.title}`)}.csv`);
}
