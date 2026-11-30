import Image from "next/image";

// The loading picture of the whole system, the same as the landing page opening: the logo gives a little heartbeat thump, a pulse line draws
// under it and three green dots hop. `fullScreen` covers the page (opening a portal); the default sits in the middle of the place that is loading.
// No state or effects, so it also draws on the server and in the first paint.
export default function PulseLoader({
  fullScreen = false,
  page = false,
  label = "Loading",
  size = 56,
}: {
  fullScreen?: boolean;
  // The page itself is loading: the logo sits in the exact middle of the content area (beside the menu, under the top bar) on every page, whatever it is nested in.
  page?: boolean;
  label?: string;
  size?: number;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={`pl-root ${fullScreen ? "pl-full" : page ? "pl-page" : "pl-inline"}`}
    >
      <style>{`
        .pl-root { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
        .pl-full { position: fixed; inset: 0; z-index: 9000; background: #fff; gap: 14px; }
        .pl-page { position: fixed; top: var(--shell-top, 0px); left: var(--shell-left, 0px); right: 0; bottom: 0; z-index: 40; background: rgba(255,255,255,0.8); pointer-events: none; gap: 12px; }
        .pl-inline { padding: 56px 16px; width: 100%; }
        .pl-logo { animation: pl-thump 1.1s ease-in-out infinite; }
        .pl-logo img { border-radius: 16px; box-shadow: 0 8px 22px rgba(18,63,43,0.14); }
        .pl-line { width: 120px; height: auto; overflow: visible; }
        /* The whole line is always there (so the loader is symmetrical and exactly centred); a bright beat runs along it. */
        .pl-line .pl-run { stroke-dasharray: 0.28 1.28; stroke-dashoffset: 0.28; animation: pl-run 1.2s linear infinite; }
        .pl-name { font-size: 17px; font-weight: 800; color: #123f2b; letter-spacing: -0.01em; }
        .pl-dots { display: flex; gap: 6px; }
        .pl-dots span { width: 8px; height: 8px; border-radius: 9999px; background: #4ac214; animation: pl-hop 0.9s ease-in-out infinite; }
        .pl-dots span:nth-child(2) { animation-delay: 0.15s; background: #3a7f35; }
        .pl-dots span:nth-child(3) { animation-delay: 0.3s; background: #a8e87a; }
        @keyframes pl-thump { 0%, 100% { transform: scale(1); } 18% { transform: scale(1.12); } 32% { transform: scale(0.98); } 46% { transform: scale(1.07); } 62% { transform: scale(1); } }
        @keyframes pl-run { 0% { stroke-dashoffset: 0.28; } 100% { stroke-dashoffset: -1; } }
        @keyframes pl-hop { 0%, 100% { transform: translateY(0); } 40% { transform: translateY(-6px); } }
        @media (prefers-reduced-motion: reduce) {
          .pl-logo, .pl-dots span { animation: none; }
          .pl-line .pl-run { animation: none; stroke-dasharray: none; stroke-dashoffset: 0; }
        }
      `}</style>

      <div className="pl-logo">
        <Image src="/logotop.png" alt="" width={size} height={size} priority />
      </div>
      <svg viewBox="0 0 150 30" className="pl-line" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M0 15H50L58 4L68 26L76 10L82 15H150" pathLength={1} stroke="#cdeec2" />
        <path className="pl-run" d="M0 15H50L58 4L68 26L76 10L82 15H150" pathLength={1} stroke="#4ac214" />
      </svg>
      {(fullScreen || page) && <p className="pl-name">Project Pulse</p>}
      <div className="pl-dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}
