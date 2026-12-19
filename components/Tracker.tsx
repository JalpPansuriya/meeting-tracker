"use client";

import { useCallback, useEffect, useState } from "react";
import { Board } from "./Board";
import { Summary } from "./Summary";
import { todayISO } from "@/lib/deadline";
import { EMPTY_STATE, localRepository } from "@/lib/repo";
import { SAMPLE_NOTES } from "@/lib/sample";
import type { ExtractResponse, Task, TrackerState } from "@/lib/types";

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className="h-4.5 w-4.5" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3.5 w-3.5" aria-hidden="true">
      <path strokeLinecap="round" d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function Tracker() {
  const [state, setState] = useState<TrackerState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);

  const [notes, setNotes] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void localRepository.load().then((loaded) => {
      if (cancelled) return;
      if (loaded) setState(loaded);
      setMeetingDate((current) => current || todayISO());
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const timer = setTimeout(() => {
      void localRepository.save(state);
    }, 250);
    return () => clearTimeout(timer);
  }, [state, hydrated]);

  const openCount = state.tasks.filter((t) => t.status !== "done").length;
  const doneCount = state.tasks.filter((t) => t.status === "done").length;

  const activeMeeting =
    (activeMeetingId
      ? state.meetings.find((m) => m.id === activeMeetingId)
      : state.meetings[0]) ?? null;

  async function handleExtract() {
    const trimmed = notes.trim();
    if (!trimmed) {
      setError("Paste or type some meeting notes first.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          notes: trimmed,
          meetingDate: meetingDate || todayISO(),
          meetingTitle: meetingTitle.trim() || undefined,
        }),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          payload && typeof payload === "object" && "error" in payload
            ? String((payload as { error: unknown }).error)
            : "Extraction failed. Your notes are still in the box — try again.";
        throw new Error(message);
      }
      const result = payload as ExtractResponse;
      setState((prev) => ({
        meetings: [result.meeting, ...prev.meetings],
        tasks: [...result.tasks, ...prev.tasks],
      }));
      setActiveMeetingId(result.meeting.id);
      setSummaryOpen(true);
      setNotes("");
      setMeetingTitle("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Extraction failed. Your notes are still in the box — try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  const handleTaskChange = useCallback((id: string, patch: Partial<Task>) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((task) =>
        task.id === id
          ? { ...task, ...patch, updatedAt: new Date().toISOString() }
          : task,
      ),
    }));
  }, []);

  const handleTaskDelete = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((task) => task.id !== id),
    }));
  }, []);

  function handleAddTask() {
    const now = new Date().toISOString();
    const task: Task = {
      id: crypto.randomUUID(),
      meetingId: activeMeeting?.id ?? "",
      title: "",
      owner: null,
      deadline: null,
      deadlineText: null,
      status: "todo",
      confidence: "high",
      sourceText: null,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
  }

  async function handleClearAll() {
    if (!window.confirm("Delete all meetings and tasks saved in this browser?")) return;
    await localRepository.clear();
    setState(EMPTY_STATE);
    setActiveMeetingId(null);
    setError(null);
  }

  function handleSample() {
    setNotes(SAMPLE_NOTES);
    setMeetingTitle("");
    setError(null);
  }

  const hasData = state.meetings.length > 0 || state.tasks.length > 0;

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-20 border-b border-stone-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <CheckIcon />
            </div>
            <div className="leading-tight">
              <h1 className="text-[15px] font-semibold tracking-tight text-stone-900">
                Meeting Action Tracker
              </h1>
              <p className="hidden text-[11px] text-stone-500 sm:block">
                From meeting notes to owned, dated tasks.
              </p>
            </div>
          </div>
          {state.tasks.length > 0 && (
            <div className="flex items-center gap-4 text-xs text-stone-500">
              <span>
                <strong className="font-semibold text-stone-800">{openCount}</strong> open
              </span>
              <span>
                <strong className="font-semibold text-stone-800">{doneCount}</strong> completed
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1360px] flex-1 items-start gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(320px,380px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!busy) void handleExtract();
            }}
            className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Meeting notes
              </h2>
              <button
                type="button"
                onClick={handleSample}
                className="text-xs font-medium text-indigo-600 transition hover:text-indigo-700"
              >
                Use sample notes
              </button>
            </div>

            <div className="mb-2 grid grid-cols-[minmax(0,1fr)_142px] gap-2">
              <label>
                <span className="sr-only">Meeting title</span>
                <input
                  value={meetingTitle}
                  onChange={(e) => setMeetingTitle(e.target.value)}
                  placeholder="Meeting title (optional)"
                  maxLength={200}
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-indigo-400 focus:bg-white"
                />
              </label>
              <label>
                <span className="sr-only">Meeting date</span>
                <input
                  type="date"
                  value={meetingDate}
                  onChange={(e) => setMeetingDate(e.target.value)}
                  title="Meeting date — used to resolve deadlines like “next Friday”."
                  className="w-full rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-[5px] text-xs text-stone-800 outline-none transition focus:border-indigo-400 focus:bg-white"
                />
              </label>
            </div>

            <label className="block">
              <span className="sr-only">Meeting notes</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={10}
                maxLength={20000}
                placeholder={"Paste meeting notes, minutes or a raw transcript…\n\ne.g. “Priya will update the onboarding copy by Tuesday. Marcus to fix the webhook by next Friday.”"}
                className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm leading-relaxed text-stone-800 outline-none transition placeholder:text-stone-400 focus:border-indigo-400 focus:bg-white"
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? <Spinner /> : null}
              {busy ? "Extracting tasks…" : "Extract tasks"}
            </button>

            <p className="mt-2 text-center text-[11px] leading-relaxed text-stone-400">
              Tasks, owners and deadlines are pulled out for you. Everything stays
              editable, and a failed run never clears your notes.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-700"
              >
                {error}
              </div>
            )}
          </form>

          {activeMeeting && (
            <Summary
              meeting={activeMeeting}
              open={summaryOpen}
              onToggle={() => setSummaryOpen((v) => !v)}
            />
          )}
        </div>

        <section aria-label="Task board">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-stone-900">
                Task board
              </h2>
              <p className="text-xs text-stone-500">
                Edit any field inline. Change status to move a task across columns.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddTask}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm transition hover:bg-stone-50"
              >
                <PlusIcon />
                Add task
              </button>
              {hasData && (
                <button
                  type="button"
                  onClick={() => void handleClearAll()}
                  className="rounded-lg px-2 py-1.5 text-xs font-medium text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  Clear all
                </button>
              )}
            </div>
          </div>

          <Board
            tasks={state.tasks}
            onTaskChange={handleTaskChange}
            onTaskDelete={handleTaskDelete}
          />
        </section>
      </main>
    </div>
  );
}
