"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// The consultation forms moved to the Consultation tab of the Forms page; an old link (a notice sent before) lands there, keeping the form it names.
export default function SecretaryConsultationRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace(`/secretary/forms${window.location.search}`);
  }, [router]);

  return null;
}
