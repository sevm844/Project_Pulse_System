"use client";

import Image from "next/image";
import { FINAL_PAPERS, finalPaperScore, finalTitle, type FinalPaper } from "../../_lib/finalRubric";
import type { Ratings } from "../../_lib/rubric";
import { formatDate } from "../../_lib/requirements";

// The Final Defense rubric drawn as the department's two paper forms (Oral Presentation, Final Documentation): the criteria table with
// what each rating means (click the box that fits), the rating, the total, the comments and the panelist's signature. The same sheet is
// the fill-in form (onRate/onComments given) and the read-only copy for the adviser and the Dean.
export default function FinalRubricPaper({
  course,
  groupName,
  members,
  date,
  ratings,
  onRate,
  comments,
  onComments,
  signature,
  panelistName,
  signedDate,
}: {
  course: string;
  groupName: string;
  members: string[];
  date: string | null;
  ratings: Ratings;
  onRate?: (key: string, value: number) => void;
  comments: string;
  onComments?: (value: string) => void;
  signature: string | null;
  panelistName: string;
  signedDate: string | null;
}) {
  const editable = Boolean(onRate);
  // Clicking the chosen box again leaves the criterion unrated.
  const choose = (key: string, value: number) => onRate?.(key, ratings[key] === value ? 0 : value);

  return (
    <article aria-label={finalTitle(course)} className="mx-auto w-full max-w-[816px] space-y-8 rounded border border-[#dfe8df] bg-white px-5 py-6 text-[#111] shadow-sm sm:px-10 sm:py-9">
      <header className="flex justify-end">
        <Image src="/certificate/ub-rpo-logo.png" alt="University of Batangas, College of Information and Communications Technology" width={230} height={106} priority />
      </header>

      <div>
        <h2 className="text-center font-serif text-[15px] font-bold">{finalTitle(course)}</h2>
        <dl className="mt-6 grid gap-x-6 gap-y-1 text-[13px] sm:grid-cols-[1fr_auto]">
          <div>
            <dt className="inline">Group Name: </dt>
            <dd className="inline font-semibold">{groupName}</dd>
          </div>
          <div>
            <dt className="inline">Date: </dt>
            <dd className="inline font-semibold">{date ? formatDate(date) : ""}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="inline">Members: </dt>
            <dd className="inline font-semibold">{members.join("; ")}</dd>
          </div>
        </dl>
      </div>

      {FINAL_PAPERS.map((paper) => (
        <PaperTable key={paper.id} paper={paper} ratings={ratings} editable={editable} choose={choose} />
      ))}

      <p className="flex justify-between border-t-2 border-[#333] pt-2 text-[13px] font-bold">
        <span>FINAL DEFENSE SCORE (average of the two papers)</span>
        <span aria-label="Final defense score">{Object.keys(ratings).length > 0 ? `${average(ratings)} / 100` : ""}</span>
      </p>

      <section>
        <p className="text-[13px]">Comments:</p>
        {editable ? (
          <textarea
            aria-label="Comments"
            value={comments}
            maxLength={2000}
            rows={7}
            onChange={(event) => onComments?.(event.target.value)}
            className="mt-1 w-full resize-y bg-transparent px-1 text-[13px] leading-[26px] outline-none focus:bg-[#fbfdfb]"
            style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 25px, #333 25px, #333 26px)", backgroundAttachment: "local" }}
          />
        ) : (
          <p
            className="mt-1 min-h-[182px] whitespace-pre-wrap px-1 text-[13px] leading-[26px]"
            style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 25px, #333 25px, #333 26px)" }}
          >
            {comments}
          </p>
        )}
      </section>

      <footer className="flex flex-wrap items-end justify-between gap-x-10 gap-y-8 pt-6 text-[13px]">
        <div className="flex items-end gap-2">
          <span>Panelist&apos;s Signature:</span>
          <span className="relative inline-block h-6 w-[220px] border-b border-[#333]">
            {signature && (
              // eslint-disable-next-line @next/next/no-img-element -- a small picture the panelist uploaded (PNG, JPEG or WebP, checked by the server)
              <img src={signature} alt={`Signature of ${panelistName}`} className="absolute bottom-0.5 left-2 max-h-12 max-w-[200px] object-contain" />
            )}
          </span>
        </div>
        <div className="flex items-end gap-2">
          <span>Date:</span>
          <span className="inline-block h-6 w-[170px] border-b border-[#333] px-1 text-center font-semibold">{signedDate ? formatDate(signedDate) : ""}</span>
        </div>
      </footer>
    </article>
  );
}

function average(ratings: Ratings) {
  return Math.round(((finalPaperScore(FINAL_PAPERS[0], ratings) + finalPaperScore(FINAL_PAPERS[1], ratings)) / 2) * 100) / 100;
}

function PaperTable({ paper, ratings, editable, choose }: { paper: FinalPaper; ratings: Ratings; editable: boolean; choose: (key: string, value: number) => void }) {
  const score = finalPaperScore(paper, ratings);
  const any = paper.criteria.some((criterion) => ratings[criterion.key]);

  return (
    <section>
      <h3 className="mb-2 text-center font-serif text-[14px] font-bold uppercase">{paper.title}</h3>

      {/* the table of the paper form */}
      <div className="hidden md:block">
        <table className="w-full table-fixed border-collapse text-[11.5px] leading-[15px]">
          <thead>
            <tr>
              <th className="w-[15%] border border-[#333] px-2 py-1.5 text-center font-bold">Criteria</th>
              {[1, 2, 3].map((level) => (
                <th key={level} className="border border-[#333] px-1 py-1.5 text-center font-bold">
                  {level}
                </th>
              ))}
              <th className="w-[9%] border border-[#333] px-1 py-1.5 text-center font-bold">Rating</th>
            </tr>
          </thead>
          <tbody>
            {paper.criteria.map((criterion) => (
              <tr key={criterion.key}>
                <th scope="row" className="border border-[#333] px-2 py-1.5 text-left align-top font-bold">
                  {criterion.label}
                  <span className="block font-normal">({criterion.weight}%)</span>
                </th>
                {criterion.levels.map((paragraphs, index) => {
                  const value = index + 1;
                  const on = ratings[criterion.key] === value;

                  return (
                    <td key={value} className={`border border-[#333] p-0 align-top ${on ? "bg-[#d7f7d8]" : ""}`}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={`${criterion.label}: rating ${value}`}
                        disabled={!editable}
                        onClick={() => choose(criterion.key, value)}
                        className={`block h-full w-full space-y-2 px-2 py-1.5 text-left ${editable ? "hover:bg-[#edf9e9]" : "cursor-default"}`}
                      >
                        {paragraphs.map((text) => (
                          <span key={text} className="block">
                            {text}
                          </span>
                        ))}
                      </button>
                    </td>
                  );
                })}
                <td className="border border-[#333] px-1 py-1.5 text-center align-middle text-sm font-bold" aria-label={`${criterion.label} rating`}>
                  {ratings[criterion.key] || ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* on a phone: one card per criterion with three choices */}
      <div className="space-y-5 md:hidden">
        {paper.criteria.map((criterion) => (
          <div key={criterion.key}>
            <p className="border-b border-[#333] pb-1 text-[13px] font-bold">
              {criterion.label} <span className="font-normal">({criterion.weight}%)</span>
            </p>
            <div role="radiogroup" aria-label={criterion.label} className="mt-2 space-y-2">
              {criterion.levels.map((paragraphs, index) => {
                const value = index + 1;
                const on = ratings[criterion.key] === value;

                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!editable}
                    onClick={() => choose(criterion.key, value)}
                    className={`block w-full rounded-md border px-3 py-2 text-left text-[12px] leading-4 ${on ? "border-[#123f2b] bg-[#d7f7d8] text-[#123f2b]" : "border-[#c9d3cc] bg-white text-[#59645d]"} ${editable ? "" : "cursor-default"}`}
                  >
                    <span className="mb-1 block font-bold">Rating {value}</span>
                    {paragraphs.map((text) => (
                      <span key={text} className="mb-1 block">
                        {text}
                      </span>
                    ))}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <p className="mt-2 flex justify-between border-t border-[#333] pt-1.5 text-[13px] font-bold">
        <span>TOTAL ({paper.title})</span>
        <span>{any ? `${score} / 100` : ""}</span>
      </p>
    </section>
  );
}
