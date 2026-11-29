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
