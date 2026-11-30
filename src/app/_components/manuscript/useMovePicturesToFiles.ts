"use client";

import type { Editor } from "@tiptap/react";
import { useEffect } from "react";
import { uploadPicture } from "../../_lib/manuscriptImages";
import { NOTE_EVENT } from "./paste";

function announce(message: string, tone: "info" | "warn" = "info") {
  window.dispatchEvent(new CustomEvent(NOTE_EVENT, { detail: { message, tone } }));
}

// A manuscript written before pictures became files carries each picture inside the document (a data address), which can make the document too big to save.
// When the owner opens it, those pictures are sent to the server one by one and replaced by a short reference. The node keeps its place and size in the document,
// so nothing moves; if a picture cannot be sent now it stays as it is and is tried again the next time the manuscript is opened.
export function useMovePicturesToFiles(editor: Editor | null) {
  useEffect(() => {
    if (!editor) return;

    let cancelled = false;

    // Give the shared document a moment to arrive from the other members first.
    const timer = window.setTimeout(async () => {
      if (cancelled || !editor.isEditable) return;

      const found: { pos: number; src: string }[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "image" && typeof node.attrs.src === "string" && node.attrs.src.startsWith("data:")) found.push({ pos, src: node.attrs.src });
      });
      if (found.length === 0) return;

      announce(`Moving ${found.length} ${found.length === 1 ? "picture" : "pictures"} of your manuscript to files, so it stays small enough to save. Keep this page open.`);
      let moved = 0;

      try {
        for (const item of found) {
          if (cancelled) return;

          const blob = await (await fetch(item.src)).blob();
          const bitmap = await createImageBitmap(blob);
          const width = bitmap.width;
          const height = bitmap.height;
          bitmap.close();
          const reference = await uploadPicture(blob, width, height);

          // Only if the picture is still where it was (positions do not change when a node only changes its attributes).
          const current = editor.state.doc.nodeAt(item.pos);
          if (current?.type.name === "image" && current.attrs.src === item.src) {
            editor.view.dispatch(editor.state.tr.setNodeMarkup(item.pos, undefined, { ...current.attrs, src: reference, width, height }).setMeta("addToHistory", false));
            moved += 1;
          }
        }
        announce(`${moved} ${moved === 1 ? "picture" : "pictures"} moved. Your manuscript can be saved again.`);
      } catch {
        announce(`${found.length - moved} pictures could not be moved just now (check your connection). They stay as they are; it will try again next time you open the manuscript.`, "warn");
      }
    }, 5000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [editor]);
}
