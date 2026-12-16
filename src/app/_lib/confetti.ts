// A short, quiet burst of confetti for a student who has just handed something in.
// No package: a transparent canvas over the page that removes itself after about 2.5 seconds.
// Only the system's greens are used. Nothing happens when the person asked their device to reduce motion.

const COLORS = ["#123f2b", "#3a7f35", "#4ac214", "#a8e87a", "#6fc24a"];
const COUNT = 110;
const DURATION_MS = 2600;

type Piece = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  angle: number;
  spin: number;
  color: string;
  round: boolean;
};

export function celebrate(colors: string[] = COLORS): void {
  try {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = document.createElement("canvas");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = `position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2147483000;`;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    document.body.appendChild(canvas);

    // Two bursts from the lower left and right corners, thrown up and toward the middle.
    const pieces: Piece[] = Array.from({ length: COUNT }, (_, index) => {
      const fromLeft = index % 2 === 0;
      const speed = 9 + Math.random() * 9;
      const spread = (Math.random() - 0.5) * 0.7;
      const direction = (fromLeft ? -Math.PI / 3 : (-2 * Math.PI) / 3) + spread;
      return {
        x: fromLeft ? width * 0.08 : width * 0.92,
        y: height * 0.95,
        vx: Math.cos(direction) * speed,
        vy: Math.sin(direction) * speed,
        size: 6 + Math.random() * 6,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.4,
        color: colors[Math.floor(Math.random() * colors.length)],
        round: Math.random() < 0.3,
      };
    });

    const start = performance.now();

    const frame = (now: number) => {
      const elapsed = now - start;
      context.clearRect(0, 0, width, height);
      const fade = elapsed > DURATION_MS - 700 ? Math.max(0, (DURATION_MS - elapsed) / 700) : 1;
      context.globalAlpha = fade;

      for (const piece of pieces) {
        piece.vy += 0.32;
        piece.vx *= 0.99;
        piece.x += piece.vx;
        piece.y += piece.vy;
        piece.angle += piece.spin;
        context.save();
        context.translate(piece.x, piece.y);
        context.rotate(piece.angle);
        context.fillStyle = piece.color;
        if (piece.round) {
          context.beginPath();
          context.arc(0, 0, piece.size / 2, 0, Math.PI * 2);
          context.fill();
        } else {
          context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
        }
        context.restore();
      }

      if (elapsed < DURATION_MS) {
        requestAnimationFrame(frame);
      } else {
        canvas.remove();
      }
    };

    requestAnimationFrame(frame);
  } catch {
    // A celebration must never get in the way of a submission.
  }
}
