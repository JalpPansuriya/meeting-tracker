"use client";

import { formatFullDate } from "@/lib/due";
import { PencilIcon, SpinnerIcon } from "./icons";

interface NotesPanelProps {
  mode: "expanded" | "slim";
  notes: string;
  onNotesChange: (value: string) => void;
  title: string;
  onTitleChange: (value: string) => void;
  date: string;
  onDateChange: (value: string) => void;
  onExtract: () => void;
  onSample: () => void;
  onEdit: () => void;
  onClose?: () => void;
  busy: boolean;
  progressLabel: string;
  error: string | null;
  slimTitle: string;
  slimDate: string;
  slimTaskCount: number | null;
}

const MAX_NOTES = 20_000;

export function NotesPanel({
  mode,
  notes,
  onNotesChange,
  title,
  onTitleChange,
  date,
  onDateChange,
  onExtract,
  onSample,
  onEdit,
  onClose,
  busy,
  progressLabel,
  error,
  slimTitle,
  slimDate,
  slimTaskCount,
}: NotesPanelProps) {
  if (mode === "slim") {
    return (
      <div className="flex min-h-[64px] items-center justify-between gap-4 rounded-md border border-line bg-surface px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          {busy ? (
            <>
              <p className="flex items-center gap-2 text-sm font-medium text-ink">
                <SpinnerIcon className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">{progressLabel}…</span>
              </p>
              <p className="mt-0.5 truncate text-xs tabular-nums text-muted">
                {slimTitle} · {formatFullDate(slimDate)}
              </p>
            </>
          ) : (
            <>
              <h2 className="truncate font-serif text-lg font-medium leading-snug text-ink">
                {slimTitle}
              </h2>
              <p className="mt-0.5 truncate text-xs tabular-nums text-muted">
                {formatFullDate(slimDate)}
                {slimTaskCount !== null && (
                  <>
                    {" "}
                    · {slimTaskCount} {slimTaskCount === 1 ? "task" : "tasks"}
                  </>
                )}
              </p>
            </>
          )}
        </div>
        {!busy && (
          <button
            type="button"
            onClick={onEdit}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-sm border border-line px-3 text-xs font-medium text-ink-soft transition-colors duration-150 ease-out hover:border-line-strong hover:text-ink sm:h-9"
          >
            <PencilIcon className="h-3.5 w-3.5" />
            Edit notes
          </button>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy) onExtract();
      }}
      className="animate-rise rounded-md border border-line bg-surface"
    >
      <div className="px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-3 border-b border-line pb-3">
          <label className="min-w-0 flex-1 basis-0">
            <span className="sr-only">Meeting title</span>
            <input
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder="Meeting title"
              maxLength={200}
              className="w-full bg-transparent font-serif text-xl font-medium leading-snug text-ink outline-offset-4 placeholder:text-faint"
            />
          </label>
          <label className="inline-flex shrink-0 items-center gap-2 text-sm text-muted">
            <span className="sr-only">Meeting date</span>
            <input
              type="date"
              value={date}
              onChange={(e) => onDateChange(e.target.value)}
              className="bg-transparent text-sm tabular-nums text-ink-soft outline-offset-2"
            />
          </label>
        </div>

        <label className="block">
          <span className="sr-only">Meeting notes</span>
          <textarea
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            rows={8}
            maxLength={MAX_NOTES}
            placeholder={
              "Paste the meeting notes here — minutes, a transcript, or a quick message.\n\nFor example: Priya will update the onboarding copy by Tuesday. Marcus to ship the webhook fix by next Friday."
            }
            className="block w-full resize-y bg-transparent py-4 text-md leading-7 text-ink outline-offset-2 placeholder:text-muted"
          />
        </label>
      </div>

      <div className="flex flex-col gap-3 border-t border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex items-center justify-between gap-4 text-xs text-muted sm:justify-start">
          <button
            type="button"
            onClick={onSample}
            className="inline-flex h-11 items-center underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-out hover:text-ink sm:h-auto"
          >
            Use sample notes
          </button>
          <span className="tabular-nums text-faint" aria-label={`${notes.length} of ${MAX_NOTES} characters`}>
            {notes.length.toLocaleString()} / {MAX_NOTES.toLocaleString()}
          </span>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 shrink-0 items-center rounded-sm border border-line px-3 text-xs font-medium text-muted transition-colors duration-150 ease-out hover:border-line-strong hover:text-ink sm:h-10"
            >
              Close
            </button>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-11 min-w-[184px] flex-1 items-center justify-center gap-2 rounded-sm bg-accent px-5 text-sm font-semibold text-on-accent transition-colors duration-150 ease-out hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-70 sm:flex-none"
          >
            {busy ? (
              <>
                <SpinnerIcon className="h-4 w-4" />
                {progressLabel}…
              </>
            ) : (
              "Extract tasks"
            )}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="animate-fade rounded-b-md border-t border-line bg-tint-danger px-5 py-3 text-xs leading-relaxed text-ink sm:px-8"
        >
          {error}
        </div>
      )}
    </form>
  );
}
