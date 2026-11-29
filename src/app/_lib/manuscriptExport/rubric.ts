import { saveBlob, safeFileName } from "./index";
import { loadPdfMake } from "./pdf";
import { formatDate } from "../requirements";
import { isFinalRubric, RATING_LEVELS, RUBRIC_MAX, RUBRIC_SECTIONS, rubricTitle, rubricTotal, type Ratings } from "../rubric";
import { FINAL_PAPERS, finalPaperScore, finalTitle } from "../finalRubric";

// The Proposal Defense Rubric as a PDF to print and sign: the department's paper form with the logo, the title with the course, the
// group, the criteria table with the panelist's ratings marked, the total, the comments on ruled lines and the signature.

export type RubricPdfData = {
  defenseType?: string; // "Final Defense" prints the Final rubric; anything else the Proposal rubric
  finalComments?: { oral: string; documentation: string }; // the Final rubric has comments on each paper
  projectTitle?: string; // printed on the Final rubric's papers
  course: string;
  groupName: string;
  members: string[];
  date: string | null;
  ratings: Ratings;
  comments: string;
  panelistName: string;
  signature: string | null; // a data URL
  signedDate: string | null;
};

const SIGN_H = 64; // room above the signature line, in points
// The Proposal Defense rubric prints the College of Information and Communications Technology logo, as on the paper form.
const LOGO_URL = "/certificate/ub-cict-logo-grey.png";
const LOGO_RATIO = 342 / 637;
// The Final Defense rubric carries the College of Information and Communications Technology logo.
const CICT_LOGO_URL = "/certificate/ub-cict-logo.png";
const CICT_LOGO_RATIO = 162 / 333;

async function dataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("A picture for the form could not be read."));
    reader.readAsDataURL(blob);
  });
}

async function signatureSize(signature: string): Promise<{ w: number; h: number }> {
  const bitmap = await createImageBitmap(await (await fetch(signature)).blob());
  const scale = Math.min(1, 230 / bitmap.width, SIGN_H / bitmap.height);
  const size = { w: Math.round(bitmap.width * scale), h: Math.round(bitmap.height * scale) };
  bitmap.close();

  return size;
}

export async function buildRubricPdf(data: RubricPdfData): Promise<Blob> {
  const pdfMake = await loadPdfMake();
  const logo = await dataUrl(LOGO_URL);
  const sign = data.signature ? await signatureSize(data.signature) : null;
  const total = rubricTotal(data.ratings);
  const rated = Object.keys(data.ratings).length > 0;

  const cell = (text: string, extra: object = {}) => ({ text, fontSize: 9.5, margin: [2, 2, 2, 2], ...extra });
  const head = [
    cell("Criteria", { bold: true, alignment: "center", margin: [2, 12, 2, 2] }),
    ...RATING_LEVELS.map((l) => cell(`${l.label}\n(${l.value})`, { bold: true, alignment: "center" })),
    cell("Score", { bold: true, alignment: "center", margin: [2, 12, 2, 2] }),
  ];

  const rows: unknown[][] = [head];
  for (const section of RUBRIC_SECTIONS) {
    rows.push([cell(section.title, { bold: true, colSpan: 6 }), {}, {}, {}, {}, {}]);
    for (const c of section.criteria) {
      const value = data.ratings[c.key];
      rows.push([
        cell(c.label),
        ...RATING_LEVELS.map((l) => cell(value === l.value ? "X" : "", { alignment: "center", bold: true, fillColor: value === l.value ? "#e6efe8" : undefined })),
        cell(value ? String(value) : "", { alignment: "center", bold: true }),
      ]);
    }
  }
  rows.push([cell("TOTAL", { bold: true }), cell("", { colSpan: 4 }), {}, {}, {}, cell(rated ? `${total} / ${RUBRIC_MAX}` : "", { alignment: "center", bold: true, fontSize: 8.5 })]);

  // the comments on ruled lines, like the paper
  const commentLines = data.comments.trim() ? data.comments.split("\n") : [];
  const ruled = Array.from({ length: Math.max(7, commentLines.length) }, (_, i) => ({
    text: commentLines[i] ?? " ",
    fontSize: 10,
    margin: [2, 5, 2, 1],
  }));

  const definition = {
    info: { title: `${rubricTitle(data.course)} ${data.groupName}`, author: "Project Pulse" },
    pageSize: "LETTER",
    pageMargins: [54, 40, 54, 48],
    defaultStyle: { font: "Arimo", fontSize: 10 },
    content: [
      { image: logo, width: 165, height: Math.round(165 * LOGO_RATIO), alignment: "right", margin: [0, 0, 0, 10] },
      { text: rubricTitle(data.course), font: "Tinos", bold: true, fontSize: 12.5, alignment: "center", margin: [0, 6, 0, 16] },
      {
        columns: [
          { text: [{ text: "Group Name: " }, { text: data.groupName, bold: true }], width: "*" },
          { text: [{ text: "Date: " }, { text: data.date ? formatDate(data.date) : "", bold: true }], width: "auto" },
        ],
        margin: [8, 0, 0, 2],
      },
      { text: [{ text: "Members: " }, { text: data.members.join("; "), bold: true }], margin: [8, 0, 0, 14] },
      {
        table: { headerRows: 1, widths: ["*", 52, 44, 44, 76, 48], body: rows },
        layout: { hLineWidth: () => 0.6, vLineWidth: () => 0.6, hLineColor: () => "#222", vLineColor: () => "#222" },
      },
      { text: "Comments:", margin: [8, 16, 0, 0] },
      {
        table: { widths: ["*"], body: ruled.map((line) => [line]) },
        layout: { hLineWidth: (i: number) => (i === 0 ? 0 : 0.6), vLineWidth: () => 0, hLineColor: () => "#222" },
        margin: [8, 0, 8, 0],
      },
      // As on the paper form: "Panelist's Signature: ______" and "Date: ______" on one line; the signature picture and the date sit on their lines.
      {
        columns: [
          { text: "Panelist's Signature:", width: "auto", margin: [0, SIGN_H - 11, 6, 0] },
          {
            width: 215,
            stack: [
              sign ? { image: data.signature, width: sign.w, height: sign.h, margin: [4, SIGN_H - sign.h, 0, 0] } : { text: " ", margin: [0, SIGN_H - 10, 0, 0] },
              { canvas: [{ type: "line", x1: 0, y1: 0, x2: 215, y2: 0, lineWidth: 0.6 }] },
            ],
          },
          { text: "", width: "*" },
          { text: "Date:", width: "auto", margin: [0, SIGN_H - 11, 6, 0] },
          {
            width: 150,
            stack: [
              { text: data.signedDate ? formatDate(data.signedDate) : " ", bold: true, alignment: "center", margin: [0, SIGN_H - 12, 0, 0] },
              { canvas: [{ type: "line", x1: 0, y1: 0, x2: 150, y2: 0, lineWidth: 0.6 }] },
            ],
          },
        ],
        margin: [8, 22, 8, 0],
      },
    ],
  };

  return pdfMake.createPdf(definition).getBlob();
}

// The Final Defense rubric: the department's TWO paper forms, one page each, exactly like the originals. Each has the logo, its title, the
// project title, the members, the criteria with what each rating means (the chosen one marked), its TOTAL, its own comments on ruled lines
// and its own Panelist's Signature.
export async function buildFinalRubricPdf(data: RubricPdfData): Promise<Blob> {
  const pdfMake = await loadPdfMake();
  const logo = await dataUrl(CICT_LOGO_URL);
  const sign = data.signature ? await signatureSize(data.signature) : null;
  const rated = Object.keys(data.ratings).length > 0;

  const cell = (content: unknown, extra: object = {}) => ({ ...(typeof content === "string" ? { text: content } : { stack: content }), fontSize: 7.5, margin: [2, 1.5, 2, 1.5], ...extra });

  const sheets = FINAL_PAPERS.flatMap((paper, index) => {
    const rows: unknown[][] = [
      [cell("CRITERIA", { bold: true, alignment: "center" }), cell("1", { bold: true, alignment: "center" }), cell("2", { bold: true, alignment: "center" }), cell("3", { bold: true, alignment: "center" }), cell("RATING", { bold: true, alignment: "center" })],
    ];
    for (const c of paper.criteria) {
      const value = data.ratings[c.key];
      rows.push([
        cell([{ text: c.label, bold: true }, { text: `(${c.weight}%)`, bold: true }]),
        ...c.levels.map((paragraphs, i) => cell(paragraphs.map((text) => ({ text, margin: [0, 0, 0, 2] })), { fillColor: value === i + 1 ? "#d7ecd9" : undefined })),
        cell(value ? String(value) : "", { alignment: "center", bold: true, fontSize: 11, margin: [2, 6, 2, 2] }),
      ]);
    }

    const text = (index === 0 ? data.finalComments?.oral : data.finalComments?.documentation) ?? "";
    const lines = text.trim() ? text.split("\n") : [];
    const ruled = Array.from({ length: Math.max(3, lines.length) }, (_, i) => ({ text: lines[i] ?? " ", fontSize: 10, margin: [2, 3, 2, 1] }));
    const heading = paper.id === "oral" ? ["CAPSTONE PROJECT PRESENTATION RUBRIC", "ORAL PRESENTATION"] : ["FINAL DOCUMENTATION"];

    return [
      { image: logo, width: 110, height: Math.round(110 * CICT_LOGO_RATIO), alignment: "right", margin: [0, 0, 0, 2], pageBreak: index === 0 ? undefined : "before" },
      ...heading.map((line, i) => ({ text: line, font: "Tinos", bold: true, fontSize: 12, alignment: "center", margin: [0, i === 0 ? 4 : 0, 0, i === heading.length - 1 ? 12 : 0] })),
      { text: [{ text: "PROJECT TITLE: ", bold: true }, { text: data.projectTitle ?? "", bold: true }], margin: [4, 0, 0, 3] },
      { text: [{ text: "Members: ", bold: true }, { text: data.members.join("; ") }], margin: [4, 0, 0, 8] },
      {
        table: { headerRows: 1, widths: [72, "*", "*", "*", 38], body: rows },
        layout: { hLineWidth: () => 0.6, vLineWidth: (): number => 0.6, hLineColor: (): string => "#222", vLineColor: () => "#222" },
      },
      { text: [{ text: "TOTAL   ", bold: true }, { text: rated ? `${finalPaperScore(paper, data.ratings)} / 100` : "______", bold: true }], alignment: "center", margin: [0, 4, 0, 2] },
      {
        unbreakable: true,
        stack: [
      { text: "Comments:", bold: true, margin: [4, 4, 0, 0] },
      {
        table: { widths: ["*"], body: ruled.map((line) => [line]) },
        layout: { hLineWidth: (i: number) => (i === 0 ? 0 : 0.6), vLineWidth: (): number => 0, hLineColor: (): string => "#222" },
        margin: [4, 0, 4, 0],
      },
      // As on the paper: the signature sits on a line with "Panelist's Signature" under it.
      {
        stack: [
          sign ? { image: data.signature, width: sign.w, height: sign.h, margin: [4, SIGN_H - sign.h, 0, 0] } : { text: " ", margin: [0, SIGN_H - 10, 0, 0] },
          { canvas: [{ type: "line", x1: 0, y1: 0, x2: 240, y2: 0, lineWidth: 0.6 }] },
          { text: "Panelist's Signature", margin: [0, 2, 0, 0] },
        ],
        margin: [4, 6, 0, 0],
      },
        ],
      },
    ];
  });

  const definition = {
    info: { title: `${finalTitle(data.course)} ${data.groupName}`, author: "Project Pulse" },
    pageSize: "LETTER",
    pageMargins: [40, 22, 40, 22],
    defaultStyle: { font: "Arimo", fontSize: 10 },
    content: sheets,
  };

  return pdfMake.createPdf(definition).getBlob();
}

export async function downloadRubricPdf(data: RubricPdfData) {
  const final = data.defenseType ? isFinalRubric(data.defenseType) : false;
  const blob = final ? await buildFinalRubricPdf(data) : await buildRubricPdf(data);
  saveBlob(blob, `${safeFileName(`${data.course} ${final ? "Final" : "Proposal"} Defense Rubric ${data.groupName} ${data.panelistName}`)}.pdf`);
}
