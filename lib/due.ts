import { todayISO } from "./deadline";

const DAY_MS = 86_400_000;

function dayDiff(deadline: string, now: Date): number | null {
  const due = Date.parse(`${deadline}T00:00:00Z`);
  const today = Date.parse(`${todayISO(now)}T00:00:00Z`);
  if (Number.isNaN(due) || Number.isNaN(today)) return null;
  return Math.round((due - today) / DAY_MS);
}

/** "Due today" | "Due in 3d" | "Overdue 2d" — compact label for deadline chips. */
export function dueLabel(deadline: string, now: Date = new Date()): string {
  const diff = dayDiff(deadline, now);
  if (diff === null) return deadline;
  if (diff === 0) return "Due today";
  if (diff > 0) return `Due in ${diff}d`;
  return `Overdue ${-diff}d`;
}

/** True when the deadline falls between today and 7 days from today, inclusive. */
export function isDueThisWeek(deadline: string | null, now: Date = new Date()): boolean {
  if (!deadline) return false;
  const diff = dayDiff(deadline, now);
  return diff !== null && diff >= 0 && diff <= 7;
}

/** "14 Dec 2026" — dates are rendered in UTC so they never shift by timezone. */
export function formatFullDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const letters = words.slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "");
  return letters.join("");
}
