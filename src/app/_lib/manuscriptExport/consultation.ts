import { saveBlob, safeFileName } from "./index";
import { loadPdfMake } from "./pdf";
import { formatDate } from "../requirements";
import type { ConsultationForm } from "../consultation";

// Form F-ACAD-08 as a document to print and keep, laid out like the school's paper: the code, the university, the title, the college, the academic year and
// semester, the faculty, the table of seven lines, "Request for extra form if necessary", the faculty's signature and date, "Noted" with the Department
// Chairperson's signature, and the revision line. Made in the browser with the same pdfmake / docx the other forms use.

const CODE = "F-ACAD-08";
const REVISION = ["Revision No.: 2", "Issue Date: September 19, 2019", "Revision Date: September 12, 2019"];
const TITLE = "Students’ Consultation with Teachers Individual Report";
const LOGO_URL = "/certificate/ub-ovpaa-logo.png";
const LOGO_RATIO = 107 / 245;
// Empty boxes below the lines (only to look like the paper) and the room the table may take on the one page, in points.
const MIN_ROWS = 4;
const TABLE_BUDGET = 300;
// Column widths in points (the page is 504 wide): date, names, course/year, matter, remarks (the rest).
const COLS = [52, 90, 46, 182];
const HEADINGS = ["Date", "Names", "Course/\nYear", "Matter(s) consulted/\nAction Taken", "Remarks"];

const semesterWord = (semester: string) => semester.replace(/\s*semester$/i, "");

// The text size that keeps the whole form on ONE page: the longer the students wrote, the smaller (never below 7 points). Estimated from the text, because a
// table that runs onto a second page would take the signatures with it.
export function fitFontSize(form: ConsultationForm): number {
  const sizes = [9, 8.5, 8, 7.5, 7];

  for (const size of sizes) {
    const lineHeight = size * 1.25;
    const perLine = (width: number) => Math.max(8, Math.floor((width - 6) / (size * 0.5)));
    let height = 0;

    for (const row of form.rows) {
      const names = row.names.split("\n").reduce((sum, name) => sum + Math.max(1, Math.ceil(name.length / perLine(COLS[1]))), 0);
      const lines = Math.max(names, Math.ceil(row.matter.length / perLine(COLS[3])), Math.ceil((row.remarks ?? "").length / perLine(134)), 1);
      height += lines * lineHeight + 6;
    }
    height += Math.max(0, MIN_ROWS - form.rows.length) * (lineHeight + 14);

    if (height <= TABLE_BUDGET) return size;
  }

  return sizes[sizes.length - 1];
}

async function dataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("A picture for the form could not be read."));
    reader.readAsDataURL(blob);
  });
}

async function pictureSize(picture: string, maxW: number, maxH: number) {
  const bitmap = await createImageBitmap(await (await fetch(picture)).blob());
  const scale = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
  const size = { w: Math.round(bitmap.width * scale), h: Math.round(bitmap.height * scale) };
  bitmap.close();

  return size;
}

export async function buildConsultationPdf(form: ConsultationForm): Promise<Blob> {
  const pdfMake = await loadPdfMake();
  const logo = await dataUrl(LOGO_URL);
  const faculty = form.adviser_signature ? await pictureSize(form.adviser_signature, 170, 44) : null;
  const chair = form.dean_signature ? await pictureSize(form.dean_signature, 170, 44) : null;

  const fontSize = fitFontSize(form);
  const cell = (text: string, extra: object = {}) => ({ text, fontSize, margin: [3, 2, 3, 2], ...extra });
  const head = HEADINGS.map((h) => cell(h, { alignment: "center", fontSize: Math.min(fontSize, 8.5) }));
  const body: unknown[][] = form.rows.map((r) => [
    cell(formatDate(r.consult_date)),
    cell(r.names),
    cell(r.course_year ?? ""),
    cell(r.matter),
    cell(r.remarks ?? ""),
  ]);
  for (let i = body.length; i < MIN_ROWS; i++) body.push([cell(" ", { margin: [3, 7, 3, 7] }), cell(" "), cell(" "), cell(" "), cell(" ")]);

  const signBlock = (picture: string | null, size: { w: number; h: number } | null, date: string | null, width: number) => ({
    width,
    stack: [
      picture && size ? { image: picture, width: size.w, height: size.h, alignment: "center", margin: [0, 44 - size.h, 0, 0] } : { text: " ", margin: [0, 34, 0, 0] },
      { canvas: [{ type: "line", x1: 0, y1: 0, x2: width, y2: 0, lineWidth: 0.6 }] },
      { text: date ? formatDate(date) : " ", fontSize: 9, bold: true, alignment: "center", margin: [0, 2, 0, 0] },
    ],
  });

  const definition = {
    info: { title: `${CODE} ${form.group_name} ${form.school_year} ${form.semester}`, author: "Project Pulse" },
    pageSize: "LETTER",
    pageMargins: [54, 44, 54, 44],
    defaultStyle: { font: "Arimo", fontSize: 10 },
    content: [
      {
        columns: [
          { text: CODE, width: "*", margin: [0, 6, 0, 0] },
          { image: logo, width: 150, height: Math.round(150 * LOGO_RATIO), alignment: "right" },
        ],
      },
      { text: TITLE, bold: true, alignment: "center", fontSize: 11.5, margin: [0, 22, 0, 6] },
      { text: form.college, alignment: "center", decoration: "underline", margin: [0, 0, 0, 1] },
      { text: "College/Department", bold: true, alignment: "center" },
      { text: `AY ${form.school_year}, ${semesterWord(form.semester)} Semester`, bold: true, alignment: "center", margin: [0, 3, 0, 14] },
      { text: [{ text: "Name of Faculty: " }, { text: form.faculty ?? "", decoration: "underline", bold: true }], margin: [8, 0, 0, 8] },
      {
        table: { headerRows: 1, widths: [...COLS, "*"], body: [head, ...body] },
        layout: { hLineWidth: (): number => 0.6, vLineWidth: (): number => 0.6, hLineColor: (): string => "#222", vLineColor: (): string => "#222" },
      },
      { text: "(Request for extra form if necessary)", fontSize: 9.5, margin: [4, 3, 0, 0] },
      {
        columns: [
          {
            width: 210,
            stack: [signBlock(form.adviser_signature ?? null, faculty, form.adviser_signed_at, 190), { text: "Signature & Date\n(Faculty)", alignment: "center", margin: [0, 2, 20, 0] }],
          },
          { width: "*", text: "" },
          {
            width: 200,
            stack: [
              { text: "Noted:", margin: [0, 0, 0, 0] },
              signBlock(form.dean_signature ?? null, chair, form.dean_signed_at, 190),
              { text: "Department Chairperson", alignment: "center", margin: [0, 2, 0, 0] },
              // The Dean is the Chairperson and the Dean/Director: his signature and date go on both lines.
              { stack: [signBlock(form.dean_signature ?? null, chair, form.dean_signed_at, 190)], margin: [0, 6, 0, 0] },
              { text: "Dean/Director", alignment: "center", margin: [0, 2, 0, 0] },
            ],
          },
        ],
        margin: [8, 18, 0, 0],
      },
      {
        columns: REVISION.map((text) => ({ text, width: "*", fontSize: 9.5 })),
        margin: [0, 14, 0, 0],
      },
    ],
  };

  return pdfMake.createPdf(definition).getBlob();
}

export async function buildConsultationDocx(form: ConsultationForm): Promise<Blob> {
  const d = await import("docx");
  const logoBytes = new Uint8Array(await (await fetch(LOGO_URL)).arrayBuffer());
  const font = "Arial";
  const run = (text: string, bold = false, size = 20, underline = false) => new d.TextRun({ text, bold, font, size, underline: underline ? {} : undefined });
  const para = (children: InstanceType<typeof d.TextRun>[], extra: { align?: (typeof d.AlignmentType)[keyof typeof d.AlignmentType]; before?: number; after?: number } = {}) =>
    new d.Paragraph({ alignment: extra.align, spacing: { before: extra.before, after: extra.after }, children });
  const cell = (children: InstanceType<typeof d.Paragraph>[], width: number) =>
    new d.TableCell({ width: { size: width, type: d.WidthType.DXA }, margins: { top: 50, bottom: 50, left: 70, right: 70 }, children });
  const wordSize = Math.round(fitFontSize(form) * 2);
  const lines = (text: string, size = wordSize) => (text || " ").split("\n").map((line) => para([run(line, false, size)]));

  const widths = [1250, 2300, 900, 2700, 2210];
  const head = new d.TableRow({ tableHeader: true, children: HEADINGS.map((h, i) => cell(h.split("\n").map((line) => para([run(line, false, 19)], { align: d.AlignmentType.CENTER })), widths[i])) });
  const rows = form.rows.map(
    (r) => new d.TableRow({ children: [cell(lines(formatDate(r.consult_date)), widths[0]), cell(lines(r.names), widths[1]), cell(lines(r.course_year ?? ""), widths[2]), cell(lines(r.matter), widths[3]), cell(lines(r.remarks ?? ""), widths[4])] }),
  );
  for (let i = rows.length; i < MIN_ROWS; i++) {
    rows.push(new d.TableRow({ height: { value: 420, rule: d.HeightRule.ATLEAST }, children: widths.map((w) => cell([para([run(" ")])], w)) }));
  }

  const picture = async (image: string | null | undefined) => {
    if (!image) return [para([run(" ")], { before: 700 })];
    const size = await pictureSize(image, 170, 44);
    const data = new Uint8Array(await (await fetch(image)).arrayBuffer());

    return [new d.Paragraph({ alignment: d.AlignmentType.CENTER, children: [new d.ImageRun({ type: data[0] === 0xff ? "jpg" : "png", data, transformation: { width: Math.round((size.w * 4) / 3), height: Math.round((size.h * 4) / 3) } })] })];
  };
  const none = { style: d.BorderStyle.NONE, size: 0, color: "FFFFFF" };

  const signCell = async (image: string | null | undefined, date: string | null, label: string[], width: number, top: InstanceType<typeof d.Paragraph>[] = []) =>
    new d.TableCell({
      width: { size: width, type: d.WidthType.DXA },
      borders: { top: none, left: none, right: none, bottom: none },
      children: [...top, ...(await picture(image)), para([run(date ? formatDate(date) : " ", true, 18)], { align: d.AlignmentType.CENTER }), ...label.map((t) => para([run(t, false, 20)], { align: d.AlignmentType.CENTER }))],
    });


  const sign = new d.Table({
    width: { size: 9360, type: d.WidthType.DXA },
    columnWidths: [4300, 760, 4300],
    borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
    rows: [
      new d.TableRow({
        children: [
          await signCell(form.adviser_signature, form.adviser_signed_at, ["Signature & Date", "(Faculty)"], 4300),
          new d.TableCell({ width: { size: 760, type: d.WidthType.DXA }, borders: { top: none, left: none, right: none, bottom: none }, children: [para([run(" ")])] }),
          new d.TableCell({
            width: { size: 4300, type: d.WidthType.DXA },
            borders: { top: none, left: none, right: none, bottom: none },
            children: [
              para([run("Noted:", false, 20)]),
              ...(await picture(form.dean_signature)),
              para([run(form.dean_signed_at ? formatDate(form.dean_signed_at) : " ", true, 18)], { align: d.AlignmentType.CENTER }),
              para([run("Department Chairperson", false, 20)], { align: d.AlignmentType.CENTER }),
              ...(await picture(form.dean_signature)),
              para([run(form.dean_signed_at ? formatDate(form.dean_signed_at) : " ", true, 18)], { align: d.AlignmentType.CENTER }),
              para([run("Dean/Director", false, 20)], { align: d.AlignmentType.CENTER }),
            ],
          }),
        ],
      }),
    ],
  });

  const doc = new d.Document({
    creator: "Project Pulse",
    title: `${CODE} ${form.group_name}`,
    sections: [
      {
        properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 900, right: 1440, bottom: 900, left: 1440 } } },
        children: [
          para([run(CODE, false, 20)]),
          new d.Paragraph({
            alignment: d.AlignmentType.RIGHT,
            spacing: { after: 200 },
            children: [new d.ImageRun({ type: "png", data: logoBytes, transformation: { width: 190, height: Math.round(190 * LOGO_RATIO) } })],
          }),
          para([run(TITLE, true, 23)], { align: d.AlignmentType.CENTER, after: 120 }),
          para([run(form.college, false, 20, true)], { align: d.AlignmentType.CENTER }),
          para([run("College/Department", true, 20)], { align: d.AlignmentType.CENTER }),
          para([run(`AY ${form.school_year}, ${semesterWord(form.semester)} Semester`, true, 20)], { align: d.AlignmentType.CENTER, after: 240 }),
          para([run("Name of Faculty: ", false, 20), run(form.faculty ?? "", true, 20, true)], { after: 160 }),
          new d.Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: d.WidthType.DXA }, columnWidths: widths, rows: [head, ...rows] }),
          para([run("(Request for extra form if necessary)", false, 19)], { before: 60, after: 360 }),
          sign,
          para([run(REVISION.join("      "), false, 19)], { before: 480 }),
        ],
      },
    ],
  });

  return d.Packer.toBlob(doc);
}

export async function downloadConsultationForm(form: ConsultationForm, format: "pdf" | "docx") {
  const blob = format === "pdf" ? await buildConsultationPdf(form) : await buildConsultationDocx(form);
  saveBlob(blob, `${safeFileName(`Consultation Form ${form.group_name} ${form.school_year} ${form.semester} no ${form.form_no}`)}.${format}`);
}
