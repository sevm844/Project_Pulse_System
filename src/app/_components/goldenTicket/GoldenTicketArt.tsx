// The school's Golden Ticket, drawn with plain CSS so it stays sharp at any width. Everything is sized in container units (cqw), so the whole ticket scales like a picture.
// Gold and navy are the ticket's own colours (the user's printed ticket); the rest of the system keeps its greens.
const GOLD = "linear-gradient(115deg, #f0b323 0%, #ffe680 38%, #f6c23c 62%, #e39a14 100%)";
const NAVY = "#1c2142";

function Stars({ n }: { n: number }) {
  return <span aria-hidden="true" style={{ letterSpacing: "0.25em" }}>{"★".repeat(n)}</span>;
}

export default function GoldenTicketArt({ locked = false, shine = true }: { locked?: boolean; shine?: boolean }) {
  return (
    <div style={{ containerType: "inline-size" }} className="w-full">
      <style>{`
        @keyframes gt-sweep { 0% { transform: translateX(-130%) skewX(-18deg); } 55%, 100% { transform: translateX(260%) skewX(-18deg); } }
        @media (prefers-reduced-motion: reduce) { .gt-shine { display: none; } }
      `}</style>
      <div
        role="img"
        aria-label={locked ? "Golden Ticket, not given yet" : "Golden Ticket for the Capstone Final Defense"}
        className="relative overflow-hidden"
        style={{
          aspectRatio: "2.2 / 1",
          background: NAVY,
          borderRadius: "2.2cqw",
          padding: "1.3cqw",
          filter: locked ? "grayscale(1) brightness(0.92)" : undefined,
          opacity: locked ? 0.55 : 1,
          boxShadow: locked ? "none" : "0 3cqw 6cqw rgba(28,33,66,0.28)",
        }}
      >
        <div className="grid h-full" style={{ gridTemplateColumns: "11fr 1.6fr 6fr 82fr", background: GOLD, borderRadius: "1.4cqw", color: NAVY, overflow: "hidden" }}>
          {/* The stub: CAPSTONE and a barcode, turned on its side. */}
          <div className="flex items-center justify-center" style={{ borderRight: `0.35cqw dashed ${NAVY}`, margin: "1.2cqw 0 1.2cqw 1.2cqw" }}>
            <div className="flex items-center" style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", gap: "1.2cqw" }}>
              <span style={{ fontWeight: 900, fontSize: "3.9cqw", letterSpacing: "0.03em", lineHeight: 1 }}>CAPSTONE</span>
              <span
                aria-hidden="true"
                style={{
                  width: "3.4cqw",
                  height: "10cqw",
                  background: `repeating-linear-gradient(to bottom, ${NAVY} 0 0.5cqw, transparent 0.5cqw 0.9cqw, ${NAVY} 0.9cqw 1.1cqw, transparent 1.1cqw 1.8cqw, ${NAVY} 1.8cqw 2.6cqw, transparent 2.6cqw 3cqw)`,
                }}
              />
            </div>
          </div>

          {/* The perforation. */}
          <div className="flex items-center justify-center" aria-hidden="true">
            <span style={{ height: "88%", width: "0.9cqw", backgroundImage: `radial-gradient(circle, ${NAVY} 0.4cqw, transparent 0.45cqw)`, backgroundSize: "0.9cqw 2.3cqw", backgroundRepeat: "repeat-y" }} />
          </div>

          {/* CONGRATULATIONS! */}
          <div className="flex items-center justify-center" style={{ margin: "1.2cqw 0", border: `0.3cqw dotted ${NAVY}`, borderRadius: "0.6cqw" }}>
            <span style={{ writingMode: "vertical-rl", transform: "rotate(180deg)", fontWeight: 800, fontSize: "2.5cqw", letterSpacing: "0.1em" }}>CONGRATULATIONS!</span>
          </div>

          {/* The main part. */}
          <div className="flex min-w-0 flex-col" style={{ padding: "1.2cqw 2.2cqw 1cqw" }}>
            <p className="text-center" style={{ fontSize: "2.2cqw", fontStyle: "italic", fontWeight: 600, letterSpacing: "0.06em" }}>
              <Stars n={5} /> CAPSTONE FINAL DEFENSE <Stars n={5} />
            </p>
            <p className="text-center" style={{ fontSize: "8cqw", fontStyle: "italic", fontWeight: 900, lineHeight: 1.05, margin: "0.6cqw 0 0.7cqw", letterSpacing: "0.01em" }}>GOLDEN TICKET</p>
            <div className="flex items-center justify-center" style={{ background: NAVY, color: "#f6c23c", padding: "0.7cqw 0", fontSize: "2.6cqw", fontStyle: "italic", fontWeight: 800, letterSpacing: "0.18em" }}>
              <span style={{ marginRight: "1.6cqw" }}>★</span>
              <span style={{ WebkitTextStroke: "0.12cqw #f6c23c", color: "transparent" }}>YOU HAVE BEEN CHOSEN</span>
              <span style={{ marginLeft: "1.6cqw" }}>★</span>
            </div>
            <p className="text-center" style={{ fontSize: "3.1cqw", fontWeight: 800, lineHeight: 1.15, marginTop: "1cqw" }}>
              COLLEGE OF INFORMATION AND
              <br />
              COMMUNICATIONS TECHNOLOGY
            </p>
            <p className="mt-auto text-center" style={{ fontSize: "2cqw", letterSpacing: "0.06em" }}>
              <Stars n={6} /> WWW.UB.EDU.PH <Stars n={6} />
            </p>
          </div>
        </div>

        {shine && !locked && (
          <span
            aria-hidden="true"
            className="gt-shine pointer-events-none absolute inset-y-0 left-0 w-1/3"
            style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.55), transparent)", animation: "gt-sweep 4.5s ease-in-out infinite" }}
          />
        )}
      </div>
    </div>
  );
}
