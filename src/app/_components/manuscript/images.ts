// Pictures are kept inside the document (as data), so each one is shrunk first. A capstone paper can hold many screenshots of the system, so the aim is about
// 100 KB per picture (a page is 6.5 inches wide, so 1000 px is already sharper than print): the first of the choices below that reaches the aim is used, and a
// picture that cannot reach it is kept at its smallest form as long as it stays under the server's limit. Animated GIFs become still pictures.
const ALLOWED = ["image/png", "image/jpeg", "image/gif", "image/webp"];
const MAX_CHARS = 1_400_000;
const TARGET_CHARS = 135_000; // about 100 KB of picture

type Decoded = { source: CanvasImageSource; width: number; height: number; release: () => void };

// createImageBitmap decodes without putting a picture on the page, so browsers that delay loading images
// (data-saver modes) cannot leave it waiting. The <img> route is only a fallback for older browsers.
async function decode(file: File): Promise<Decoded> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      throw new Error("That file could not be read as a picture.");
    }
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () =>
      resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as a picture."));
    };
    image.src = url;
  });
}

import { uploadPicture } from "../../_lib/manuscriptImages";

export type Picture = { src: string; width: number; height: number };

const FILE_TARGET_BYTES = 450_000; // a picture kept as a file: sharp enough to read a screen, still light
const FILE_MAX_BYTES = 1_900_000; // the server accepts 2 MB

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// The picture as a file: the first of these choices that is light enough, else the lightest. Returns null when the browser cannot draw it.
async function encodeForFile(image: Decoded): Promise<{ blob: Blob; width: number; height: number } | null> {
  const attempts: { width: number; type: string; quality?: number }[] = [
    { width: 1400, type: "image/png" },
    { width: 1400, type: "image/jpeg", quality: 0.85 },
    { width: 1200, type: "image/jpeg", quality: 0.75 },
    { width: 1000, type: "image/jpeg", quality: 0.65 },
  ];
  let best: { blob: Blob; width: number; height: number } | null = null;

  for (const attempt of attempts) {
    const scale = Math.min(1, attempt.width / image.width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) return null;
    if (attempt.type === "image/jpeg") {
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image.source, 0, 0, canvas.width, canvas.height);

    const blob = await toBlob(canvas, attempt.type, attempt.quality);
    if (!blob) continue;
    if (blob.size <= FILE_TARGET_BYTES) return { blob, width: canvas.width, height: canvas.height };
    if (!best || blob.size < best.blob.size) best = { blob, width: canvas.width, height: canvas.height };
  }

  return best && best.blob.size <= FILE_MAX_BYTES ? best : null;
}

// The picture as data plus its size: the size goes into the document so the page keeps room for the picture before it has loaded (no jumping while pasting).
export async function imageToPicture(file: File): Promise<Picture> {
  if (!ALLOWED.includes(file.type)) throw new Error("Use a PNG, JPEG, GIF or WebP picture.");
  if (file.size > 15 * 1024 * 1024) throw new Error("That picture is too large. Choose one under 15 MB.");

  const image = await decode(file);

  try {
    // The normal way: the picture is kept on the server as a file and the document holds only a short reference.
    try {
      const encoded = await encodeForFile(image);
      if (encoded) return { src: await uploadPicture(encoded.blob, encoded.width, encoded.height), width: encoded.width, height: encoded.height };
    } catch {
      // The upload failed (no connection, or the server said no): keep the picture inside the document instead, as small as possible, so nothing is lost.
    }

    const attempts: { width: number; type: string; quality?: number }[] = [
      { width: 1000, type: "image/png" },
      { width: 1000, type: "image/jpeg", quality: 0.82 },
      { width: 1000, type: "image/jpeg", quality: 0.7 },
      { width: 900, type: "image/jpeg", quality: 0.62 },
      { width: 760, type: "image/jpeg", quality: 0.55 },
    ];
    let smallest: Picture | null = null;

    for (const attempt of attempts) {
      const scale = Math.min(1, attempt.width / image.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));

      const context = canvas.getContext("2d");
      if (!context) break;

      if (attempt.type === "image/jpeg") {
        // JPEG has no transparency: paint white first so it does not turn black.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(image.source, 0, 0, canvas.width, canvas.height);

      const data = canvas.toDataURL(attempt.type, attempt.quality);
      const picture = { src: data, width: canvas.width, height: canvas.height };
      if (data.length <= TARGET_CHARS) return picture;
      if (!smallest || data.length < smallest.src.length) smallest = picture;
    }

    if (smallest && smallest.src.length <= MAX_CHARS) return smallest;
  } finally {
    image.release();
  }

  throw new Error("That picture is too detailed to keep in the document. Try a smaller one.");
}

export async function imageToDataUrl(file: File): Promise<string> {
  return (await imageToPicture(file)).src;
}
