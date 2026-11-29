"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import RemoveIconButton from "../RemoveIconButton";
import { deleteSignature, fetchSignature, saveSignature, signatureDataUrl } from "../../_lib/certificates";
import { errorMessage } from "../../_lib/groups";

// "Your signature": the picture an adviser or the Dean signs forms with. It is uploaded once, cropped to the ink and shown big so it can be checked; the system
// places it (with the date) when the person signs. Calls onChange(has) so the page knows whether signing is possible.
export default function SignatureCard({ onChange }: { onChange?: (has: boolean) => void }) {
  const [signature, setSignature] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchSignature()
      .then((picture) => {
        if (cancelled) return;
        setSignature(picture);
        onChange?.(Boolean(picture));
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });

    return () => {
      cancelled = true;
    };
    // onChange is only a callback to tell the page; it never needs to restart the load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");

    try {
      if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) throw new Error("Choose a PNG, JPEG or WebP picture of your signature.");
      const saved = await saveSignature(await signatureDataUrl(file));
      setSignature(saved);
      onChange?.(true);
    } catch (err) {
      setError(errorMessage(err, "The signature could not be saved."));
    }

    setBusy(false);
  }

  async function remove() {
    setBusy(true);

    try {
      await deleteSignature();
      setSignature(null);
      onChange?.(false);
    } catch (err) {
      setError(errorMessage(err, "The signature could not be removed."));
    }

    setBusy(false);
  }

  return (
    <div className="rounded-xl border border-[#dfe8df] bg-white p-4">
      <p className="text-sm font-semibold text-[#203028]">Your signature</p>
      <p className="mt-1 text-xs leading-5 text-[#7b877f]">The system prints it, with the date, when you sign a form. Upload it once, or leave it out and sign the downloaded form by hand. Supported file types: PNG, JPEG or WebP picture.</p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg border border-[#dfe8df] bg-white px-4 py-2 text-xs font-semibold hover:bg-[#f3f7f1]">
          {signature ? "Change signature" : "Upload signature"}
          <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={(event) => void upload(event)} className="hidden" />
        </label>
        {signature && <RemoveIconButton label="Remove signature" disabled={busy} onClick={() => void remove()} />}
        {loaded && !signature && <span className="text-xs text-[#7b877f]">No signature uploaded: the form will print with a blank line to sign by hand.</span>}
      </div>
      {signature && (
        // eslint-disable-next-line @next/next/no-img-element -- the person's own signature picture (PNG, checked by the server)
        <img src={signature} alt="Your signature" className="mt-3 max-h-28 max-w-full rounded-lg border border-[#dfe8df] bg-white p-2 object-contain" />
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs font-semibold text-[#b42318]">
          {error}
        </p>
      )}
    </div>
  );
}
