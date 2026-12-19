const DAY_MS = 86_400_000;

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
];

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

export function todayISO(now: Date = new Date()): string {
  return toISODate(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function toISODate(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function validDate(year: number, month: number, day: number): string | null {
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month || check.getUTCDate() !== day) return null;
  return toISODate(ms);
}

function parseISO(iso: string): number | null {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(iso.trim());
  if (!m) return null;
  const out = validDate(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return out === null ? null : Date.parse(`${out}T00:00:00Z`);
}

function monthIndex(token: string): number {
  for (let i = 0; i < MONTHS.length; i++) {
    if (MONTHS[i] === token || (token.length === 3 && MONTHS[i].startsWith(token))) {
      return i;
    }
  }
  return -1;
}

/**
 * Resolves a natural-language deadline ("next Friday", "in 2 days", "25/12",
 * "Dec 25", "eom") into a YYYY-MM-DD date anchored on the meeting date.
 * Returns null when the phrase cannot be resolved deterministically.
 */
export function resolveDeadline(
  raw: string | null | undefined,
  meetingDateISO: string,
): string | null {
  if (!raw) return null;
  const base = parseISO(meetingDateISO) ?? parseISO(todayISO());
  if (base === null) return null;

  let text = raw.toLowerCase().replace(/[,()]/g, " ").replace(/\s+/g, " ").trim();
  text = text.replace(/^(by|before|due|on|no later than|around|sometime)\s+/, "");
  text = text.replace(/^(eod|eow|end of day|end of week)\s+/, "");
  text = text
    .replace(/\s+(at\s+)?\d{1,2}(:\d{2})?\s*(am|pm)$/, "")
    .replace(/\s+\d{1,2}:\d{2}$/, "")
    .replace(/\s+(at\s+)?(noon|midnight)$/, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!text) return null;

  const iso = parseISO(text);
  if (iso !== null) return toISODate(iso);

  if (text === "today" || text === "tonight" || text === "end of day" || text === "eod") {
    return toISODate(base);
  }
  if (text === "tomorrow") return toISODate(base + DAY_MS);
  if (text === "day after tomorrow") return toISODate(base + 2 * DAY_MS);

  const numeric = /^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2,4}))?$/.exec(text);
  if (numeric) {
    const day = Number(numeric[1]);
    const month = Number(numeric[2]) - 1;
    if (numeric[3]) {
      let year = Number(numeric[3]);
      if (numeric[3].length === 2) year += 2000;
      return validDate(year, month, day);
    }
    let year = new Date(base).getUTCFullYear();
    if (validDate(year, month, day) === null) return null;
    if ((validDate(year, month, day) as string) < toISODate(base)) year += 1;
    return validDate(year, month, day);
  }

  const inN = /^in\s+(\d{1,3})\s*(day|week|month)s?$/.exec(text);
  if (inN) {
    const n = Number(inN[1]);
    if (inN[2] === "day") return toISODate(base + n * DAY_MS);
    if (inN[2] === "week") return toISODate(base + n * 7 * DAY_MS);
    const d = new Date(base);
    return validDate(
      d.getUTCFullYear(),
      d.getUTCMonth() + n,
      d.getUTCDate(),
    );
  }

  if (text === "next week") return toISODate(base + 7 * DAY_MS);

  if (text === "end of week" || text === "eow" || text === "this week") {
    const ahead = (5 - new Date(base).getUTCDay() + 7) % 7;
    return toISODate(base + ahead * DAY_MS);
  }

  if (text === "end of month" || text === "eom") {
    const d = new Date(base);
    return toISODate(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  }

  for (let i = 0; i < WEEKDAYS.length; i++) {
    const full = WEEKDAYS[i];
    const short = full.slice(0, 3);
    const m = new RegExp(`^(?:(next|this|coming)\\s+)?(${full}|${short})$`).exec(text);
    if (!m) continue;
    const ahead = (i - new Date(base).getUTCDay() + 7) % 7;
    const offset = m[1] === "next" && ahead === 0 ? 7 : ahead;
    return toISODate(base + offset * DAY_MS);
  }

  const monthTokens = MONTHS.map((m) => `${m}|${m.slice(0, 3)}`).join("|");
  const mdm = new RegExp(
    `^(?:(?:${monthTokens})\\s+(\\d{1,2})(?:st|nd|rd|th)?|(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${monthTokens}))(?:\\s+(\\d{4}))?$`,
  ).exec(text);
  if (mdm) {
    const day = Number(mdm[1] ?? mdm[2]);
    const token = text.split(/\s+/).find((w) => monthIndex(w) >= 0);
    if (!token) return null;
    const month = monthIndex(token);
    if (mdm[3]) return validDate(Number(mdm[3]), month, day);
    const year = new Date(base).getUTCFullYear();
    const candidate = validDate(year, month, day);
    if (candidate === null) return null;
    return candidate < toISODate(base) ? validDate(year + 1, month, day) : candidate;
  }

  return null;
}

export function isOverdue(
  deadline: string | null,
  status: string,
  now: Date = new Date(),
): boolean {
  if (!deadline || status === "done") return false;
  const t = parseISO(deadline);
  if (t === null) return false;
  const today = parseISO(todayISO(now)) as number;
  return t < today;
}

export function formatDeadline(deadline: string | null): string {
  if (!deadline) return "";
  const t = parseISO(deadline);
  if (t === null) return "";
  return new Date(t).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
