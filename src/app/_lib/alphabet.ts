// One A to Z rule for every list of teams (and people): letters in order, case ignored, numbers as numbers (Team 2 before Team 10).
export const compareNames = (a: string | null | undefined, b: string | null | undefined) =>
  (a ?? "").localeCompare(b ?? "", undefined, { numeric: true, sensitivity: "base" });

// A copy of the list in A to Z order by the name `nameOf` gives.
export function sortedByName<T>(items: readonly T[], nameOf: (item: T) => string | null | undefined): T[] {
  return [...items].sort((a, b) => compareNames(nameOf(a), nameOf(b)));
}
