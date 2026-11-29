"use client";

import Image from "next/image";
import { formatDate } from "../../_lib/requirements";
import { type ConsultationForm } from "../../_lib/consultation";

// Form F-ACAD-08 drawn like the school's paper: the code, the university, the title, the college, the academic year and semester, the faculty, the table of
// seven lines, "Request for extra form if necessary", the faculty's signature and date, "Noted" with the Department Chairperson's signature, and the
// revision line. Read only: the signature pictures come with the form once it is signed.
export const FORM_CODE = "F-ACAD-08";
export const FORM_REVISION = "Revision No.: 2";
export const FORM_ISSUE = "Issue Date: September 19, 2019";
export const FORM_REVISION_DATE = "Revision Date: September 12, 2019";
// The paper has room for seven lines; the screen and the printed form show at least four boxes (empty ones are only there to look like the paper), so the form always fits one page.
export const FORM_ROWS = 7;
export const FORM_MIN_ROWS = 4;

// "1st Semester" -> "1st", so the line reads "AY 2026-2027, 1st Semester" like the paper's blanks.
const semesterWord = (semester: string) => semester.replace(/\s*semester$/i, "");

export default function ConsultationPaper({ form }: { form: ConsultationForm }) {
  const blanks = Math.max(0, FORM_MIN_ROWS - form.rows.length);

  return (
    <article aria-label={`Consultation form ${form.form_no}`} className="mx-auto w-full max-w-[816px] overflow-x-auto rounded border border-[#dfe8df] bg-white px-5 py-6 text-[#111] shadow-sm sm:px-10 sm:py-9">
      <div className="min-w-[640px]">
        <header className="flex items-start justify-between gap-4">
          <p className="text-[13px]">{FORM_CODE}</p>
          <Image src="/certificate/ub-ovpaa-logo.png" alt="University of Batangas, Office of the Vice President for Academic Affairs" width={245} height={107} priority />
        </header>

        <h2 className="mt-5 text-center text-[14px] font-bold">Students&apos; Consultation with Teachers Individual Report</h2>
        <p className="mt-3 text-center text-[13px] font-bold">
          <span className="inline-block min-w-[200px] border-b border-[#111] px-2 font-normal">{form.college}</span>
          <br />
          College/Department
        </p>
        <p className="mt-1 text-center text-[13px] font-bold">
          AY {form.school_year}, {semesterWord(form.semester)} Semester
        </p>

        <p className="mt-6 text-[13px]">
          Name of Faculty: <span className="inline-block min-w-[320px] border-b border-[#111] px-1 font-semibold">{form.faculty ?? ""}</span>
        </p>

        <table className="mt-4 w-full table-fixed border-collapse text-[12px]">
          <thead>
            <tr>
              <th className="w-[12%] border border-[#333] px-1 py-1.5 text-center font-normal">Date</th>
              <th className="w-[26%] border border-[#333] px-1 py-1.5 text-center font-normal">Names</th>
              <th className="w-[10%] border border-[#333] px-1 py-1.5 text-center font-normal">
                Course/
                <br />
                Year
              </th>
              <th className="w-[27%] border border-[#333] px-1 py-1.5 text-center font-normal">
                Matter(s) consulted/
                <br />
                Action Taken
              </th>
              <th className="border border-[#333] px-1 py-1.5 text-center font-normal">Remarks</th>
            </tr>
          </thead>
          <tbody>
            {form.rows.map((row) => (
              <tr key={row.row_id}>
                <td className="border border-[#333] px-1.5 py-1 align-top">{formatDate(row.consult_date)}</td>
                <td className="whitespace-pre-line border border-[#333] px-1.5 py-1 align-top">{row.names}</td>
                <td className="border border-[#333] px-1.5 py-1 align-top">{row.course_year}</td>
                <td className="whitespace-pre-line border border-[#333] px-1.5 py-1 align-top">{row.matter}</td>
                <td className="whitespace-pre-line border border-[#333] px-1.5 py-1 align-top">{row.remarks}</td>
              </tr>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <tr key={`blank-${i}`} aria-hidden="true">
                {[0, 1, 2, 3, 4].map((cell) => (
                  <td key={cell} className="h-[22px] border border-[#333]" />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-[12px]">(Request for extra form if necessary)</p>

        <div className="mt-8 grid grid-cols-2 gap-10 text-[12.5px]">
          <div className="self-end">
            <Signature picture={form.adviser_signature ?? null} date={form.adviser_signed_at} alt="Signature of the faculty" />
            <p className="mx-auto mt-0.5 w-fit text-center leading-4">
              Signature &amp; Date
              <br />
              (Faculty)
            </p>
          </div>
          <div>
            <p className="mb-1">Noted:</p>
            <Signature picture={form.dean_signature ?? null} date={form.dean_signed_at} alt="Signature of the Department Chairperson" />
            <p className="mt-0.5 text-center">Department Chairperson</p>
            <div className="mt-3">
              <Signature picture={form.dean_signature ?? null} date={form.dean_signed_at} alt="Signature of the Dean/Director" />
              <p className="mt-0.5 text-center">Dean/Director</p>
            </div>
          </div>
        </div>

        <footer className="mt-8 flex flex-wrap justify-between gap-2 text-[12px]">
          <span>{FORM_REVISION}</span>
          <span>{FORM_ISSUE}</span>
          <span>{FORM_REVISION_DATE}</span>
        </footer>
      </div>
    </article>
  );
}

// A line to sign on: the signature picture sits on it and the date the system placed is under the picture, like the paper's "Signature & Date".
function Signature({ picture, date, alt }: { picture: string | null; date: string | null; alt: string }) {
  return (
    <div>
      <span className="relative block h-20 border-b border-[#111]">
        {picture && (
          // eslint-disable-next-line @next/next/no-img-element -- the signer's own signature picture (PNG, checked by the server)
          <img src={picture} alt={alt} className="absolute bottom-1 left-1/2 max-h-[72px] max-w-[85%] -translate-x-1/2 object-contain" />
        )}
      </span>
      <span className="block min-h-4 text-center text-[11px] font-semibold">{date ? formatDate(date) : ""}</span>
    </div>
  );
}
