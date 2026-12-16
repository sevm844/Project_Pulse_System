"use client";

import { useEffect, useRef, useState } from "react";

function sizeText(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// The file box of an assignment. After a file is chosen it is checked in the browser (type, size, and that it can be read): a line fills
// up to 100% and the words "Ready to submit" appear. Nothing is sent to the server yet; the Submit button does that. The cross takes the
// file out again in case it was the wrong one.
export default function FilePicker({
  file,
  onFile,
  onReady,
  allowedTypes,
  maxMb,
  disabled = false,
}: {
  file: File | null;
  onFile: (file: File | null) => void;
  onReady: (ready: boolean) => void;
  allowedTypes: string[];
  maxMb: number;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [problem, setProblem] = useState("");
  const done = file !== null && problem === "" && progress >= 100;

  // Keep the parent informed about whether the file is ready.
  useEffect(() => {
    onReady(done);
  }, [done, onReady]);

  useEffect(() => {
    if (!file) {
      // After a submit (or the cross) the same file can be chosen again.
      if (input.current) input.current.value = "";
      queueMicrotask(() => {
        setProgress(0);
        setProblem("");
      });
      return;
    }

    queueMicrotask(() => {
      setProgress(0);
      setProblem("");
    });

    const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";

    if (allowedTypes.length > 0 && !allowedTypes.includes(extension)) {
      queueMicrotask(() => setProblem(`This kind of file is not accepted. Choose a ${allowedTypes.map((type) => type.toUpperCase()).join(", ")} file.`));
      return;
    }

    if (file.size > maxMb * 1024 * 1024) {
      queueMicrotask(() => setProblem(`This file is ${sizeText(file.size)}. The limit is ${maxMb} MB.`));
      return;
    }

    if (file.size === 0) {
      queueMicrotask(() => setProblem("This file is empty."));
      return;
    }

    // Read the file once (the browser tells how far it got), and never fill faster than about a second so the line can be seen.
    let cancelled = false;
    let read = 0;
    let shown = 0;
    const started = performance.now();
    const reader = new FileReader();

    reader.onprogress = (event) => {
      if (event.lengthComputable) read = (event.loaded / event.total) * 100;
    };
    reader.onload = () => {
      read = 100;
    };
    reader.onerror = () => {
      if (!cancelled) setProblem("This file could not be read. Choose it again.");
    };
    reader.readAsArrayBuffer(file);

    const timer = window.setInterval(() => {
      if (cancelled) return;
      const paced = Math.min(100, ((performance.now() - started) / 900) * 100);
      shown = Math.max(shown, Math.min(read, paced));
      setProgress(Math.round(shown));
      if (shown >= 100) window.clearInterval(timer);
    }, 40);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (reader.readyState === 1) reader.abort();
    };
  }, [file, allowedTypes, maxMb]);

  function clear() {
    onFile(null);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={allowedTypes.map((type) => `.${type}`).join(",")}
        disabled={disabled}
        onChange={(event) => onFile(event.target.files?.[0] ?? null)}
        className="sr-only"
        tabIndex={-1}
      />

      {!file ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => input.current?.click()}
          className="flex w-full items-center gap-3 rounded-xl border border-dashed border-[#c9d9cd] bg-white px-4 py-4 text-left transition hover:border-[#123f2b] hover:bg-[#f3f7f1] disabled:opacity-50"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0 text-[#59645d]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5" />
            <path d="M5 15v3a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3" />
          </svg>
          <span className="text-sm font-semibold text-[#203028]">Choose a file</span>
        </button>
      ) : (
        <div className={`rounded-xl border bg-white px-4 py-3 ${problem ? "border-[#e8b4ae]" : "border-[#dfe8df]"}`}>
          <div className="flex items-center gap-3">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0 text-[#59645d]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
              <path d="M14 3v5h5" />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#203028]">{file.name}</p>
              <p className="text-xs text-[#7b877f]">{sizeText(file.size)}</p>
            </div>
            <button
              type="button"
              onClick={clear}
              aria-label="Remove this file"
              title="Remove this file"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#59645d] transition hover:bg-[#f3f7f1] hover:text-[#b42318]"
            >
              <svg viewBox="0 0 12 12" aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
              </svg>
            </button>
          </div>

          {problem ? (
            <p role="alert" className="mt-3 text-xs text-[#b42318]">
              {problem}
            </p>
          ) : (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-[#e3eadd]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Checking the file">
                <div className="h-full rounded-full bg-[#3a7f35] transition-[width] duration-100" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-1.5 flex justify-between text-xs">
                <span className={done ? "font-semibold text-[#123f2b]" : "text-[#7b877f]"}>{done ? "Ready to submit" : "Checking your file..."}</span>
                <span className="text-[#7b877f]">{progress}%</span>
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
