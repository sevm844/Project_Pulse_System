"use client";

import { useEffect, useState, type FormEvent } from "react";
import PulseLoader from "../PulseLoader";
import { Field, Fields } from "../records/CardParts";
import { errorMessage } from "../../_lib/groups";
import { formatDateTime } from "../../_lib/requirements";
import { fetchMyVideo, saveMyVideo, type TeamVideo } from "../../_lib/video";

// The Video tab of the student: the ONE YouTube link of the team's video. Any member can send it or replace it; only the Dean reads it.
export default function StudentVideo() {
  const [video, setVideo] = useState<TeamVideo | null | undefined>(undefined);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchMyVideo()
      .then((loaded) => !cancelled && setVideo(loaded))
      .catch((err) => {
        if (cancelled) return;
        setVideo(null);
        setError(errorMessage(err, "Unable to load your team's video."));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function send(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    try {
      const saved = await saveMyVideo(url.trim());
      setVideo(saved);
      setUrl("");
      setNotice("The link was sent to the Dean.");
    } catch (err) {
      setError(errorMessage(err, "The link could not be sent."));
    }

    setBusy(false);
  }

  if (video === undefined) return <PulseLoader page />;

  return (
    <div className="mt-6 max-w-3xl space-y-5">
      <p className="text-sm leading-6 text-[#59645d]">
        Send the YouTube link of your team&apos;s video. Your team has <span className="font-semibold text-[#203028]">one video</span>; you can replace the link later. Only the Dean sees it.
      </p>

      {video && (
        <section aria-label="The video you sent" className="rounded-xl border border-[#edf2ec] bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#203028]">Your team&apos;s video</p>
              <p className="mt-0.5 break-all text-xs text-[#7b877f]">{video.url}</p>
            </div>
            <a href={video.url} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#dfe8df] px-3 py-1 text-xs font-semibold hover:bg-[#f3f7f1]">
              Open video
            </a>
          </div>
          <Fields>
            <Field label="Sent by">{video.submitted_by ?? "Not recorded"}</Field>
            <Field label="Last changed">{formatDateTime(video.updated_at)}</Field>
            <Field label="Seen by">The Dean</Field>
          </Fields>
        </section>
      )}

      <form onSubmit={(event) => void send(event)} className="rounded-xl border border-[#edf2ec] bg-[#fbfdfb] p-4">
        <label className="block text-xs font-bold uppercase tracking-wide text-[#7b877f]" htmlFor="video-link">
          {video ? "Replace the link" : "YouTube link"}
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <input
            id="video-link"
            type="url"
            inputMode="url"
            required
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="min-w-0 flex-1 rounded-lg border border-[#dfe8df] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#123f2b] focus:ring-2 focus:ring-[#d7f7d8]"
          />
          <button type="submit" disabled={busy || url.trim() === ""} className="rounded-lg bg-[#123f2b] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50">
            {busy ? "Sending..." : video ? "Replace link" : "Send link"}
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-5 text-[#7b877f]">Paste the address of one YouTube video, for example https://www.youtube.com/watch?v=... or https://youtu.be/...</p>

        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs text-green-700">
            {notice}
          </p>
        )}
      </form>
    </div>
  );
}
