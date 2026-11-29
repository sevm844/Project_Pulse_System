"use client";

import Image from "next/image";
import { FINAL_PAPERS, finalPaperScore, finalTitle, type FinalPaper } from "../../_lib/finalRubric";
import type { Ratings } from "../../_lib/rubric";

export type FinalComments = { oral: string; documentation: string };

// The Final Defense rubric drawn as the department's TWO paper forms, each one complete on its own, exactly like the originals:
// "Capstone Project Presentation Rubric - Oral Presentation" and "Final Documentation", each with the logo, the project title, the members,
// the criteria table (click the box that fits), its TOTAL, its own Comments and its own Panelist's Signature. The same sheets are the
// fill-in form (onRate/onComments given) and the read-only copy for the adviser and the Dean.
export default function FinalRubricPaper({
  course,
  projectTitle,
  members,
  ratings,
  onRate,
  comments,
  onComments,
  signature,
  panelistName,
}: {
  course: string;
  projectTitle: string;
  members: string[];
  ratings: Ratings;
  onRate?: (key: string, value: number) => void;
  comments: FinalComments;
  onComments?: (paper: keyof FinalComments, value: string) => void;
  signature: string | null;
  panelistName: string;
}) {
  const editable = Boolean(onRate);
  // Clicking the chosen box again leaves the criterion unrated.
  const choose = (key: string, value: number) => onRate?.(key, ratings[key] === value ? 0 : value);
  const [oral, documentation] = FINAL_PAPERS;
  const rated = Object.keys(ratings).length > 0;
  const score = Math.round(((finalPaperScore(oral, ratings) + finalPaperScore(documentation, ratings)) / 2) * 100) / 100;

  return (
    <div aria-label={finalTitle(course)} className="space-y-6">
      {FINAL_PAPERS.map((paper) => (
        <Sheet
          key={paper.id}
          paper={paper}
          projectTitle={projectTitle}
          members={members}
          ratings={ratings}
          editable={editable}
          choose={choose}
          comments={comments[paper.id]}
          onComments={onComments ? (value) => onComments(paper.id, value) : undefined}
          signature={signature}
          panelistName={panelistName}
        />
      ))}

      {/* Worked out by the system from the two papers; it is not part of the paper forms. */}
      <p className="text-center text-sm text-[#59645d]" aria-live="polite">
        Final defense score (the average of the two papers): <span className="font-semibold text-[#203028]">{rated ? `${score} / 100` : "-"}</span>
      </p>
    </div>
  );
}

function Sheet({
  paper,
  projectTitle,
  members,
  ratings,
  editable,
  choose,
  comments,
  onComments,
  signature,
  panelistName,
}: {
  paper: FinalPaper;
  projectTitle: string;
  members: string[];
  ratings: Ratings;
  editable: boolean;
  choose: (key: string, value: number) => void;
  comments: string;
  onComments?: (value: string) => void;
  signature: string | null;
  panelistName: string;
}) {
  const score = finalPaperScore(paper, ratings);
  const any = paper.criteria.some((criterion) => ratings[criterion.key]);

  return (
    <article aria-label={paper.title} className="mx-auto w-full max-w-[816px] rounded border border-[#dfe8df] bg-white px-5 py-6 text-[#111] shadow-sm sm:px-10 sm:py-9">
      <header className="flex justify-end">
        <Image src="/certificate/ub-cict-logo.png" alt="University of Batangas, College of Information and Communications Technology" width={200} height={97} priority />
      </header>

      <h2 className="mt-6 text-center font-serif text-[15px] font-bold uppercase">
        {paper.id === "oral" ? (
          <>
            Capstone Project Presentation Rubric
            <br />
            Oral Presentation
          </>
        ) : (
          "Final Documentation"
        )}
      </h2>

      <dl className="mt-7 space-y-1 text-[13px]">
        <div>
          <dt className="inline font-bold">PROJECT TITLE: </dt>
          <dd className="inline font-semibold">{projectTitle}</dd>
        </div>
        <div>
          <dt className="inline font-bold">Members: </dt>
          <dd className="inline font-semibold">{members.join("; ")}</dd>
        </div>
      </dl>

      {/* the table of the paper form */}
      <div className="mt-6 hidden md:block">
        <table className="w-full table-fixed border-collapse text-[11.5px] leading-[15px]">
          <thead>
            <tr>
              <th className="w-[15%] border border-[#333] px-2 py-1.5 text-center font-bold">CRITERIA</th>
              {[1, 2, 3].map((level) => (
                <th key={level} className="border border-[#333] px-1 py-1.5 text-center font-bold">
                  {level}
                </th>
              ))}
              <th className="w-[9%] border border-[#333] px-1 py-1.5 text-center font-bold">RATING</th>
            </tr>
          </thead>
          <tbody>
            {paper.criteria.map((criterion) => (
              <tr key={criterion.key}>
                <th scope="row" className="border border-[#333] px-2 py-1.5 text-left align-top font-bold">
                  {criterion.label}
                  <span className="block">({criterion.weight}%)</span>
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
      <div className="mt-6 space-y-5 md:hidden">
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

      <p className="mt-6 flex justify-center gap-6 text-[13px] font-bold">
        <span>TOTAL</span>
        <span className="min-w-[90px] border-b border-[#333] text-center">{any ? `${score} / 100` : ""}</span>
      </p>

      <section className="mt-8">
        <p className="text-[13px] font-bold">Comments:</p>
        {editable ? (
          <textarea
            aria-label={`Comments on the ${paper.title}`}
            value={comments}
            maxLength={950}
            rows={paper.id === "oral" ? 4 : 3}
            onChange={(event) => onComments?.(event.target.value)}
            className="mt-1 w-full resize-y bg-transparent px-1 text-[13px] leading-[26px] outline-none focus:bg-[#fbfdfb]"
            style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 25px, #333 25px, #333 26px)", backgroundAttachment: "local" }}
          />
        ) : (
          <p
            className={`mt-1 whitespace-pre-wrap px-1 text-[13px] leading-[26px] ${paper.id === "oral" ? "min-h-[104px]" : "min-h-[78px]"}`}
            style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 25px, #333 25px, #333 26px)" }}
          >
            {comments}
          </p>
        )}
      </section>

      {/* As on the paper form: a line to sign on with "Panelist's Signature" under it; the signature picture sits on the line. */}
      <footer className="mt-12 text-[13px]">
        <span className="relative block h-20 w-[300px] border-b border-[#333]">
          {signature && (
            // eslint-disable-next-line @next/next/no-img-element -- a small picture the panelist uploaded (PNG, JPEG or WebP, checked by the server)
            <img src={signature} alt={`Signature of ${panelistName}`} className="absolute bottom-0.5 left-2 max-h-[76px] max-w-[284px] object-contain" />
          )}
        </span>
        <span className="mt-0.5 block">Panelist&apos;s Signature</span>
      </footer>
    </article>
  );
}
