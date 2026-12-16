// Tidies a picture of the Golden Ticket in the browser before it is uploaded: it cuts away the plain border around the ticket (a table, a black background),
// shrinks it to at most 1600 pixels wide and saves it as a clean JPEG. It cannot remove a watermark, straighten a crooked photo or redraw the design.

const MAX_WIDTH = 1600;

function load(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This picture could not be read. Use a PNG, JPEG or WebP picture."));
    };
    image.src = url;
  });
}

// The box that holds everything that is not the plain border colour (seen at the four corners). Measured on a small copy so it is fast.
function contentBox(image: HTMLImageElement): { x: number; y: number; w: number; h: number } {
  const scale = Math.min(1, 600 / image.naturalWidth);
  const w = Math.max(1, Math.round(image.naturalWidth * scale));
  const h = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const whole = { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight };
  if (!context) return whole;
  context.drawImage(image, 0, 0, w, h);
  const data = context.getImageData(0, 0, w, h).data;

  const pixel = (x: number, y: number) => {
    const at = (y * w + x) * 4;
    return [data[at], data[at + 1], data[at + 2]];
  };
  const corners = [pixel(0, 0), pixel(w - 1, 0), pixel(0, h - 1), pixel(w - 1, h - 1)];
  const border = [0, 1, 2].map((channel) => corners.reduce((sum, c) => sum + c[channel], 0) / 4);
  // The four corners must agree, or there is no plain border to cut.
  if (corners.some((c) => Math.abs(c[0] - border[0]) + Math.abs(c[1] - border[1]) + Math.abs(c[2] - border[2]) > 90)) return whole;

  const differs = (x: number, y: number) => {
    const [r, g, b] = pixel(x, y);
    return Math.abs(r - border[0]) + Math.abs(g - border[1]) + Math.abs(b - border[2]) > 60;
  };
  const rowHas = (y: number) => {
    let hits = 0;
    for (let x = 0; x < w; x += 2) if (differs(x, y) && ++hits >= 3) return true;
    return false;
  };
  const columnHas = (x: number) => {
    let hits = 0;
    for (let y = 0; y < h; y += 2) if (differs(x, y) && ++hits >= 3) return true;
    return false;
  };

  let top = 0;
  let bottom = h - 1;
  let left = 0;
  let right = w - 1;
  while (top < bottom && !rowHas(top)) top++;
  while (bottom > top && !rowHas(bottom)) bottom--;
  while (left < right && !columnHas(left)) left++;
  while (right > left && !columnHas(right)) right--;

  // A little room around the ticket, and never keep a sliver: if the cut would remove most of the picture the border guess was wrong.
  const pad = Math.round(Math.min(w, h) * 0.01);
  top = Math.max(0, top - pad);
  left = Math.max(0, left - pad);
  bottom = Math.min(h - 1, bottom + pad);
  right = Math.min(w - 1, right + pad);
  if ((right - left + 1) * (bottom - top + 1) < w * h * 0.4) return whole;

  const back = 1 / scale;
  return { x: Math.round(left * back), y: Math.round(top * back), w: Math.round((right - left + 1) * back), h: Math.round((bottom - top + 1) * back) };
}

export async function tidyTicketImage(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await load(file);
  const box = contentBox(image);
  const ratio = Math.min(1, MAX_WIDTH / box.w);
  const width = Math.max(1, Math.round(box.w * ratio));
  const height = Math.max(1, Math.round(box.h * ratio));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the picture.");
  context.imageSmoothingQuality = "high";
  context.drawImage(image, box.x, box.y, box.w, box.h, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
  if (!blob) throw new Error("The picture could not be prepared.");

  return { blob, width, height };
}
