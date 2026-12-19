"use client";

import type { Meeting } from "@/lib/types";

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
      <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
        {label}
      </h4>
      <ul className="space-y-1">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-stone-700">
            <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${dotClass}`} aria-hidden="true" />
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
    <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-stone-50"
      >
        <span className="min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
            Meeting summary
          </span>
          <span className="mt-0.5 block truncate text-[13px] font-medium text-stone-800">
            {meeting.title}
          </span>
        </span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          className={`h-4 w-4 shrink-0 text-stone-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div className="space-y-4 border-t border-stone-100 px-4 py-4">
          {summary && (
            <p className="text-[13px] leading-relaxed text-stone-700">{summary}</p>
          )}
          <InsightList label="Decisions" items={decisions} dotClass="bg-indigo-500" />
          <InsightList label="Open questions" items={questions} dotClass="bg-amber-500" />
          <InsightList label="References" items={references} dotClass="bg-stone-400" />

          <details className="group/notes text-xs text-stone-500">
            <summary className="cursor-pointer select-none font-medium text-stone-500 hover:text-stone-700">
              Original notes
            </summary>
            <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-stone-50 p-3 font-sans text-[12px] leading-relaxed text-stone-600">
              {meeting.rawNotes}
            </pre>
          </details>
        </div>
      )}
    </section>
  );
}
