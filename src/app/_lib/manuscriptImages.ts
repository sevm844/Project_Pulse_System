import type { JSONContent } from "@tiptap/react";
import { API_BASE_URL, apiFetch } from "./api";

// Pictures of a manuscript are files on the server. The document holds only a short reference, "mimg:<id>:<token>", and the page shows the picture from its address.
// Older documents carry the picture itself (a data address); those still work and are moved to files when their owner opens the manuscript.

export const isPictureReference = (src: unknown): src is string => typeof src === "string" && /^mimg:\d{1,10}:[a-f0-9]{32}$/.test(src);

// The address a browser loads the picture from (no sign-in is needed: the token in it is the proof).
export function pictureUrl(reference: string): string {
  const [, id, token] = reference.split(":");

  return `${API_BASE_URL}/manuscript-images/${id}/${token}`;
}

// Sends one (already shrunk) picture and returns the reference to put in the document.
export async function uploadPicture(blob: Blob, width: number, height: number): Promise<string> {
  const body = new FormData();
  body.append("file", blob, `picture.${blob.type === "image/png" ? "png" : "jpg"}`);
  body.append("width", String(width));
  body.append("height", String(height));
  const result = await apiFetch<{ src: string }>("/my-manuscript/images", { method: "POST", body });

  return result.src;
}

// A copy of the document in which every picture reference is replaced by the picture itself (a data address), for the PDF and Word files, which are made in the browser.
export async function withPicturesInside(doc: JSONContent): Promise<JSONContent> {
  const copy = structuredClone(doc) as JSONContent;
  const nodes: JSONContent[] = [];
  const visit = (node: JSONContent) => {
    if (node.type === "image" && isPictureReference(node.attrs?.src)) nodes.push(node);
    node.content?.forEach(visit);
  };
  visit(copy);

  const cache = new Map<string, string>();
  let next = 0;
  const worker = async () => {
    while (next < nodes.length) {
      const node = nodes[next++];
      const reference = node.attrs?.src as string;
      if (!cache.has(reference)) {
        const response = await fetch(pictureUrl(reference));
        if (!response.ok) throw new Error("A picture of this manuscript could not be loaded. Check your connection and try again.");
        const blob = await response.blob();
        cache.set(
          reference,
          await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          }),
        );
      }
      (node.attrs as Record<string, unknown>).src = cache.get(reference);
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, nodes.length) }, worker));

  return copy;
}
