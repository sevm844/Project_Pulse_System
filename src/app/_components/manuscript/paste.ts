import { Extension, type Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { imageToPicture, type Picture } from "./images";

// What happens when a student pastes or drops something into the manuscript:
//  1. A table of contents copied from Google Docs or Word keeps its look: each line becomes a paragraph with its page number on the right edge, dotted leader and indent.
//  2. Pictures copied together with text (Google Docs and Word give them as addresses on the internet, which the server never keeps) are fetched here and stored inside
//     the document like any picture. A picture that cannot be fetched is left out and the student is told.
//  3. A screenshot pasted from the clipboard, or picture files dropped on the page, are added as pictures.
// Progress and problems are announced to the page through the "manuscript-note" event (PasteNote shows them).

export const NOTE_EVENT = "manuscript-note";

function announce(message: string, tone: "info" | "warn" = "info") {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(NOTE_EVENT, { detail: { message, tone } }));
}

// ---------------------------------------------------------------------------------------------------------------- table of contents

const PAGE = /^(\d{1,4}|[ivxlcdm]{1,7})$/i;
const POINTS: Record<string, number> = { pt: 1, px: 0.75, in: 72, cm: 28.35, em: 11, rem: 11 };

function pointsOf(value: string | undefined) {
  const match = /(-?\d*\.?\d+)(pt|px|in|cm|em|rem)/.exec(value ?? "");

  return match ? parseFloat(match[1]) * POINTS[match[2]] : 0;
}

type Candidate = { title: string; page: string; bold: boolean; indent: number; mso: number | null };

// One pasted line is a table-of-contents line when its last piece is a page number set apart from the title: its own link (Google Docs),
// or after a tab, dots or a wide gap (Word).
function tocLineOf(el: HTMLElement): Candidate | null {
  const text = (el.textContent ?? "").replace(/ /g, " ");
  if (text.trim().length < 3 || text.length > 400) return null;

  let title = "";
  let page = "";
  const anchors = el.querySelectorAll("a");

  if (anchors.length >= 2) {
    const last = anchors[anchors.length - 1];
    const number = (last.textContent ?? "").trim();

    if (PAGE.test(number)) {
      const clone = el.cloneNode(true) as HTMLElement;
      const cloneAnchors = clone.querySelectorAll("a");
      cloneAnchors[cloneAnchors.length - 1].remove();
      title = (clone.textContent ?? "").replace(/ /g, " ");
      page = number;
    }
  }

  if (!page) {
    const match = /^(.*?\S)(?:\s*[.…]{3,}\s*|\s*\t+\s*|\s{3,})(\d{1,4}|[ivxlcdm]{1,7})\s*$/i.exec(text);

    if (match) {
      title = match[1];
      page = match[2];
    }
  }

  title = title.replace(/[.…\s]+$/, "").replace(/^\s+/, "");
  if (!page || title.length < 2) return null;

  const style = el.getAttribute("style") ?? "";
  const margin = /margin-left:\s*([^;]+)/.exec(style)?.[1] ?? /padding-left:\s*([^;]+)/.exec(style)?.[1];
  const mso = /\bMsoToc(\d)\b/.exec(el.className ?? "");
  const bold = !!el.querySelector("b, strong") || /font-weight:\s*(bold|[6-9]00)/.test(el.innerHTML.slice(0, 600));

  return { title, page, bold, indent: Math.round(pointsOf(margin)), mso: mso ? parseInt(mso[1], 10) - 1 : null };
}

// Rewrites the table-of-contents lines of the pasted HTML. Needs three or more lines, so an ordinary paragraph that ends with a number is never touched.
export function withTableOfContents(html: string): string {
  if (typeof window === "undefined" || !/<p|<div/i.test(html)) return html;

  const doc = new window.DOMParser().parseFromString(html, "text/html");
  const blocks = [...doc.body.querySelectorAll<HTMLElement>("p, div")].filter((el) => !el.querySelector("p, div, table, ul, ol") && !el.closest("table, li"));
  const found = blocks.map((el) => ({ el, line: tocLineOf(el) })).filter((item): item is { el: HTMLElement; line: Candidate } => item.line !== null);

  if (found.length < 3) return html;

  // The deeper a line is indented, the deeper its level (the distinct indents, smallest first, are levels 0, 1, 2...).
  const steps = [...new Set(found.map((item) => item.line.indent))].sort((a, b) => a - b);

  for (const { el, line } of found) {
    const level = Math.min(5, line.mso ?? steps.indexOf(line.indent));
    const paragraph = doc.createElement("p");
    paragraph.setAttribute("data-toc-page", line.page);
    paragraph.setAttribute("data-toc-level", String(level));
    if (line.bold) {
      const strong = doc.createElement("strong");
      strong.textContent = line.title;
      paragraph.appendChild(strong);
    } else {
      paragraph.textContent = line.title;
    }
    el.replaceWith(paragraph);
  }

  // An empty paragraph goes first: a pasted block that opens the paste joins the paragraph the cursor is in and would lose its page number.
  return "<p></p>" + doc.body.innerHTML;
}

// ------------------------------------------------------------------------------------------------------------------------ pictures

const ADDRESS = /^(https?:|blob:)/i;

async function fetchPicture(src: string): Promise<Picture> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(src, { credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal });
    if (!response.ok) throw new Error("not available");
    const blob = await response.blob();

    return await imageToPicture(new File([blob], "picture", { type: blob.type }));
  } finally {
    window.clearTimeout(timer);
  }
}

// Fetches the pictures that come as addresses and returns the HTML with them stored inside. How many could not be fetched is returned too.
async function withStoredPictures(html: string): Promise<{ html: string; added: number; failed: number }> {
  const doc = new window.DOMParser().parseFromString(html, "text/html");
  const images = [...doc.querySelectorAll<HTMLImageElement>("img")].filter((img) => ADDRESS.test(img.getAttribute("src") ?? ""));
  let added = 0;
  let failed = 0;
  let next = 0;

  // A few at a time, so a paper with many pictures does not open hundreds of connections at once.
  const worker = async () => {
    while (next < images.length) {
      const img = images[next++];

      try {
        const picture = await fetchPicture(img.getAttribute("src") as string);
        img.setAttribute("src", picture.src);
        img.setAttribute("width", String(picture.width));
        img.setAttribute("height", String(picture.height));
        img.removeAttribute("srcset");
        added += 1;
      } catch {
        img.remove();
        failed += 1;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, images.length) }, worker));

  return { html: doc.body.innerHTML, added, failed };
}

function hasWebPictures(html: string) {
  return /<img\b[^>]*\ssrc=["'](https?:|blob:)/i.test(html);
}

async function insertPictureFiles(editor: Editor, files: File[], at?: number) {
  let done = 0;
  let failed = 0;
  let position = at ?? editor.state.selection.to;

  for (const file of files) {
    try {
      const { src, width, height } = await imageToPicture(file);
      // A paragraph follows each picture so the cursor lands after it. insertContentAt splits the paragraph the picture lands in.
      editor
        .chain()
        .focus()
        .insertContentAt(Math.min(position, editor.state.doc.content.size), [{ type: "image", attrs: { src, width, height, alt: (file.name || "picture").replace(/\.[^.]+$/, "") } }, { type: "paragraph" }])
        .run();
      position = editor.state.selection.to;
      done += 1;
    } catch {
      failed += 1;
    }
  }

  if (failed > 0) announce(`${failed} ${failed === 1 ? "picture" : "pictures"} could not be added. Use PNG, JPEG, GIF or WebP.`, "warn");
  else if (done > 1) announce(`${done} pictures added.`);
}

export const PasteHelpers = Extension.create({
  name: "pasteHelpers",

  addProseMirrorPlugins() {
    const editor = this.editor;

    return [
      new Plugin({
        key: new PluginKey("manuscriptPasteHelpers"),
        props: {
          transformPastedHTML: (html) => withTableOfContents(html),

          handlePaste: (view, event) => {
            const data = event.clipboardData;
            if (!data || !view.editable) return false;

            const html = data.getData("text/html");
            const files = [...data.files].filter((file) => file.type.startsWith("image/"));

            // A screenshot (or a copied picture) with no text: add it as a picture.
            if (files.length > 0 && !data.getData("text/plain").trim()) {
              void insertPictureFiles(editor, files);

              return true;
            }

            // Text with pictures that come as addresses: fetch them first, then paste the whole thing.
            if (html && hasWebPictures(html)) {
              announce("Adding the pictures from what you pasted...");
              void withStoredPictures(html).then(({ html: ready, added, failed }) => {
                view.pasteHTML(ready);
                if (failed > 0) announce(`${failed} ${failed === 1 ? "picture" : "pictures"} could not be copied from the other document. Add ${failed === 1 ? "it" : "them"} with the picture button, or bring the whole paper in with Import from Word.`, "warn");
                else announce(`${added} ${added === 1 ? "picture" : "pictures"} added.`);
              });

              return true;
            }

            return false;
          },

          handleDrop: (view, event) => {
            const files = [...(event.dataTransfer?.files ?? [])].filter((file) => file.type.startsWith("image/"));
            if (files.length === 0 || !view.editable) return false;

            const at = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
            event.preventDefault();
            void insertPictureFiles(editor, files, at);

            return true;
          },
        },
      }),
    ];
  },
});
