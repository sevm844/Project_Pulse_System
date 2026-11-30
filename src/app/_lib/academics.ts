"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "./api";

// The department's courses and the sections of each. THE ONE LIST lives on the server (backend config/academics.php) and is asked for here once;
// every screen reads it through useAcademics(), so no page keeps its own copy. A section belongs to exactly one course.
export type Course = { code: string; name: string; sections: string[] };

let loaded: Course[] | null = null;
let pending: Promise<Course[]> | null = null;
const listeners = new Set<(courses: Course[]) => void>();

export function loadAcademics(): Promise<Course[]> {
  if (loaded) return Promise.resolve(loaded);

  pending ??= apiFetch<{ courses: Course[] }>("/academics")
    .then((data) => {
      loaded = data.courses;
      listeners.forEach((listener) => listener(data.courses));

      return data.courses;
    })
    .catch((error) => {
      pending = null;
      throw error;
    });

  return pending;
}

export function useAcademics() {
  const [courses, setCourses] = useState<Course[]>(loaded ?? []);

  useEffect(() => {
    listeners.add(setCourses);
    loadAcademics().catch(() => undefined);

    return () => {
      listeners.delete(setCourses);
    };
  }, []);

  return {
    courses,
    loaded: courses.length > 0,
    // Course codes in the school's order.
    codes: courses.map((course) => course.code),
    // The sections of one course (empty for "All" or an unknown course).
    sectionsOf: (code: string) => courses.find((course) => course.code === code)?.sections ?? [],
    // Every section of every course.
    allSections: courses.flatMap((course) => course.sections),
    // The degree a course leads to, as printed on the title page and certificate.
    nameOf: (code: string) => courses.find((course) => course.code === code)?.name ?? code,
  };
}

/** How a class is shown to people: "BSIT 4-1" (the stored section "IT4-1" repeats the course, so its letters are left out). Display only: stored labels keep the full section. */
export function classLabel(course: string | null | undefined, section: string | null | undefined): string {
  const c = (course ?? "").trim();
  const s = (section ?? "").trim();
  const short = s.replace(/^[A-Za-z]+(?=\d)/, "");
  return [c, short].filter(Boolean).join(" ");
}

/** Same as classLabel, for a stored label such as "BSIT IT4-1" (course, space, section). */
export function shortClassText(label: string): string {
  const [course, ...rest] = label.trim().split(/\s+/);
  return rest.length ? classLabel(course, rest.join(" ")) : label;
}
