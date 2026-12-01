import { clock12, minutesOf, SHORT_DAYS, type Slot } from "../../_lib/classSchedule";

const HOUR_PX = 42;

// The week as a plain timetable: the days across, the hours down, every class a block where it sits. `extras` are classes only one group has (dashed).
export default function WeekGrid({ slots, extras = [] }: { slots: Slot[]; extras?: Slot[] }) {
  const all = [...slots, ...extras];

  if (all.length === 0) {
    return <p className="rounded-xl border border-dashed border-[#cfe0d3] bg-[#fbfdfb] px-4 py-8 text-center text-sm text-[#7b877f]">No class entered yet.</p>;
  }

  const first = Math.min(7 * 60, ...all.map((s) => Math.floor(minutesOf(s.start) / 60) * 60));
  const last = Math.max(18 * 60, ...all.map((s) => Math.ceil(minutesOf(s.end) / 60) * 60));
  const days = all.some((s) => s.weekday === 7) ? [1, 2, 3, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6];
  const hours = Array.from({ length: (last - first) / 60 }, (_, i) => first + i * 60);
  const height = ((last - first) / 60) * HOUR_PX;

  const block = (slot: Slot, index: number, extra: boolean) => {
    const top = ((minutesOf(slot.start) - first) / 60) * HOUR_PX;
    const tall = ((minutesOf(slot.end) - minutesOf(slot.start)) / 60) * HOUR_PX;

    return (
      <div
        key={`${extra ? "x" : "c"}${index}`}
        title={`${slot.subject}: ${clock12(slot.start)} to ${clock12(slot.end)}${extra ? " (only this group)" : ""}`}
        className={`absolute inset-x-0.5 overflow-hidden rounded-md border px-1.5 py-0.5 text-[10px] leading-tight text-[#123f2b] ${
          extra ? "border-dashed border-[#3a7f35] bg-white" : "border-[#a8e87a] bg-[#d7f7d8]"
        }`}
        style={{ top: top + 1, height: Math.max(tall - 2, 16) }}
      >
        <p className="truncate font-semibold">{slot.subject}</p>
        {tall >= 34 && (
          <p className="truncate text-[#4d5751]">
            {clock12(slot.start)} to {clock12(slot.end)}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[560px]">
        <div className="grid" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` }}>
          <div />
          {days.map((day) => (
            <p key={day} className="border-l border-[#edf2ec] py-1.5 text-center text-[11px] font-semibold uppercase tracking-wide text-[#59645d]">
              {SHORT_DAYS[day]}
            </p>
          ))}
        </div>

        <div className="grid rounded-b-lg border-y border-[#edf2ec]" style={{ gridTemplateColumns: `52px repeat(${days.length}, minmax(0, 1fr))` }}>
          <div className="relative" style={{ height }}>
            {hours.map((minute, i) => (
              <span key={minute} className="absolute right-1.5 -translate-y-1/2 text-[10px] text-[#9aa59e]" style={{ top: i * HOUR_PX }}>
                {i === 0 ? "" : clock12(`${String(Math.floor(minute / 60)).padStart(2, "0")}:00`).replace(":00 ", " ")}
              </span>
            ))}
          </div>
          {days.map((day) => (
            <div
              key={day}
              className="relative border-l border-[#edf2ec]"
              style={{ height, backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, #f0f4ef ${HOUR_PX - 1}px, #f0f4ef ${HOUR_PX}px)` }}
            >
              {slots.map((s, i) => s.weekday === day && block(s, i, false))}
              {extras.map((s, i) => s.weekday === day && block(s, i, true))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
