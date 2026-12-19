"use client";

import { formatFullDate } from "@/lib/due";
import type { Meeting } from "@/lib/types";
import { ChevronDownIcon } from "./icons";

interface SummaryProps {
  meeting: Meeting;
  open: boolean;
  onToggle: () => void;
}

function InsightList({
  label,
  items,
  dotClass,
}: {
  label: string;
  items: string[];
  dotClass: string;
}) {
  if (items.length === 0) return null;
  return (
    <div>
      <h4 className="mb-1.5 text-2xs font-semibold uppercase tracking-[0.09em] text-muted">
        {label}
      </h4>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm leading-relaxed text-ink-soft">
            <span className={`mt-[7px] h-1 w-1 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Summary({ meeting, open, onToggle }: SummaryProps) {
  const insights = meeting.insights;
  if (!insights) return null;
  const { summary, decisions, questions, references } = insights;
  const hasInsights =
    summary.length > 0 ||
    decisions.length > 0 ||
    questions.length > 0 ||
    references.length > 0;
  if (!hasInsights) return null;

  return (
    <section className="border-y border-line">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-3 py-3 text-left"
      >
        <span className="shrink-0 font-serif text-md font-medium text-ink">
          Meeting brief
        </span>
        <span className="min-w-0 flex-1 truncate font-serif text-md italic text-ink-soft">
          {meeting.title}
        </span>
        <span className="hidden shrink-0 text-xs tabular-nums text-muted sm:inline">
          {formatFullDate(meeting.occurredOn)}
        </span>
        <ChevronDownIcon
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-150 ease-out ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="animate-fade pb-5 pt-1">
          {summary && (
            <p className="max-w-[68ch] text-sm leading-relaxed text-ink-soft">{summary}</p>
          )}

          <div className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-3">
            <InsightList label="Decisions" items={decisions} dotClass="bg-ink-soft" />
            <InsightList label="Open questions" items={questions} dotClass="bg-muted" />
            <InsightList label="References" items={references} dotClass="bg-line-strong" />
          </div>

          <details className="mt-4 text-xs text-muted">
            <summary className="inline-flex min-h-8 cursor-pointer select-none items-center font-medium text-muted transition-colors duration-150 ease-out hover:text-ink">
              Original notes
            </summary>
            <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap rounded-sm border border-line bg-paper p-3 font-sans text-xs leading-relaxed text-ink-soft">
              {meeting.rawNotes}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
}
