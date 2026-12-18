"use client";

import PulseLoader from "../../../_components/PulseLoader";
import { useEffect, useState } from "react";
import StudentShell from "../../_components/StudentShell";
import GoogleManuscriptPanel from "../../../_components/manuscript/GoogleManuscriptPanel";
import ManuscriptEditor from "../../../_components/manuscript/ManuscriptEditor";
import { fetchGoogleManuscript, type GoogleManuscriptStatus } from "../../../_lib/googleManuscript";

import BackButton from "../../../_components/BackButton";
// The manuscript is written in the system's own editor, unless the school has switched on Google Docs (the server answers which).
export default function StudentOfficialManuscriptPage() {
  const [google, setGoogle] = useState<GoogleManuscriptStatus | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;

    fetchGoogleManuscript()
      .then((status) => {
        if (!cancelled) setGoogle(status);
      })
      .catch(() => {
        // If the answer cannot be read, fall back to the system's own editor rather than a blank page.
        if (!cancelled) setGoogle(null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <StudentShell title="Manuscript">
      <BackButton href="/student/manuscript" label="All documents" className="mb-3" />
      {google === undefined && <PulseLoader page />}
      {google?.enabled ? <GoogleManuscriptPanel docUrl={google.doc_url} /> : google !== undefined && <ManuscriptEditor />}
    </StudentShell>
  );
}
