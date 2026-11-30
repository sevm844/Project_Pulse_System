import type { JSONContent } from "@tiptap/react";
import { withPicturesInside } from "../manuscriptImages";
import { blocksFromDocument, contentWidthOf, fitToWidth, measurePictures, pictureSources, type ExportOptions } from "./model";

export type { ExportOptions, PageLayout, TitlePage } from "./model";
export type ExportFormat = "pdf" | "docx";

// Turn a manuscript into a PDF or Word file and hand it to the browser as a download. Everything happens in the
// browser from the saved document; nothing is sent anywhere.
export async function exportManuscript(saved: JSONContent, format: ExportFormat, options: ExportOptions): Promise<void> {
  // Pictures kept as files on the server are brought in first: the PDF and Word file are made here in the browser.
  const content = await withPicturesInside(saved);
  const blocks = fitToWidth(blocksFromDocument(content, await measurePictures(pictureSources(content))), contentWidthOf(options.layout ?? "thesis"));
  const blob = format === "pdf" ? await (await import("./pdf")).buildPdf(blocks, options) : await (await import("./docx")).buildDocx(blocks, options);

  saveBlob(blob, `${safeFileName(options.fileName)}.${format}`);
}

// Hand a finished file to the browser as a download.
export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// A name any computer accepts.
export const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|\r\n]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Manuscript";
