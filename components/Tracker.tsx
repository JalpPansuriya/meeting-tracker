"use client";

import { useCallback, useEffect, useState } from "react";
import { todayISO } from "@/lib/deadline";
import { EMPTY_STATE, localRepository } from "@/lib/repo";
import { SAMPLE_NOTES } from "@/lib/sample";
import type { ExtractResponse, Task, TrackerState } from "@/lib/types";
import { Board } from "./Board";
import { NotesPanel } from "./NotesPanel";
import { Summary } from "./Summary";
import { ThemeToggle } from "./ThemeToggle";

const PROGRESS_LABELS = ["Reading notes", "Finding owners", "Resolving dates"];

export function Tracker() {
  const [state, setState] = useState<TrackerState>(EMPTY_STATE);
  const [hydrated, setHydrated] = useState(false);

  const [notes, setNotes] = useState("");
  const [meetingTitle, setMeetingTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState("");
  const [notesOpen, setNotesOpen] = useState(true);
  const [extracting, setExtracting] = useState(false);
  const [progressIndex, setProgressIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(true);

  const [announcement, setAnnouncement] = useState("");
  const [deleted, setDeleted] = useState<{ task: Task } | null>(null);
  const [newTaskId, setNewTaskId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void localRepository.load().then((loaded) => {
      if (cancelled) return;
      if (loaded && (loaded.meetings.length > 0 || loaded.tasks.length > 0)) {
        setState(loaded);
        setNotesOpen(loaded.tasks.length === 0 || loaded.meetings.length === 0);
      }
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

  useEffect(() => {
    if (!extracting) return;
    const id = setInterval(() => {
      setProgressIndex((i) => (i + 1) % PROGRESS_LABELS.length);
    }, 1400);
    return () => clearInterval(id);
  }, [extracting]);

  useEffect(() => {
    if (!deleted) return;
    const id = setTimeout(() => setDeleted(null), 7000);
    return () => clearTimeout(id);
  }, [deleted]);

  useEffect(() => {
    if (!confirmClear) return;
    const id = setTimeout(() => setConfirmClear(false), 4000);
    return () => clearTimeout(id);
  }, [confirmClear]);

  const announce = useCallback((message: string) => setAnnouncement(message), []);

  const hasTasks = state.tasks.length > 0;
  const activeMeeting =
    (activeMeetingId
      ? state.meetings.find((m) => m.id === activeMeetingId)
      : undefined) ??
    state.meetings[0] ??
    null;

  const showSlim = extracting || !notesOpen;
  const slimTitle = activeMeeting?.title ?? "Meeting notes";
  const slimDate = activeMeeting?.occurredOn ?? meetingDate;
  const slimTaskCount = activeMeeting
    ? state.tasks.filter((t) => t.meetingId === activeMeeting.id).length
    : null;

  async function handleExtract() {
    const trimmed = notes.trim();
    if (!trimmed) {
      setError("Paste or type some meeting notes first.");
      announce("No notes to extract. Paste or type some meeting notes first.");
      return;
    }
    setError(null);
    setProgressIndex(0);
    setExtracting(true);
    setNotesOpen(false);
    setAnnouncement("Reading notes.");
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
      setNotesOpen(false);
      const count = result.tasks.length;
      setAnnouncement(
        count === 0
          ? `No tasks found in ${result.meeting.title}. Your notes are kept — add tasks manually.`
          : `Extracted ${count} ${count === 1 ? "task" : "tasks"} from ${result.meeting.title}.`,
      );
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Extraction failed. Your notes are still in the box — try again.";
      setError(message);
      setNotesOpen(true);
      setAnnouncement(`Extraction failed. ${message}`);
    } finally {
      setExtracting(false);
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

  function handleTaskDelete(id: string) {
    const target = state.tasks.find((t) => t.id === id);
    if (!target) return;
    setState((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
    if (newTaskId === id) setNewTaskId(null);
    if (target.title.trim()) setDeleted({ task: target });
  }

  function handleUndo() {
    if (!deleted) return;
    const task = deleted.task;
    setState((prev) =>
      prev.tasks.some((t) => t.id === task.id)
        ? prev
        : { ...prev, tasks: [task, ...prev.tasks] },
    );
    setDeleted(null);
    setAnnouncement(`Restored “${task.title.trim() || "Untitled task"}”.`);
  }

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
    setNotesOpen(false);
    setNewTaskId(task.id);
    setAnnouncement("New task added to To do. Type a title and press Enter to save.");
  }

  function handleClearClick() {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setConfirmClear(false);
    void localRepository.clear().then(() => {
      setState(EMPTY_STATE);
      setActiveMeetingId(null);
      setNotesOpen(true);
      setDeleted(null);
      setNewTaskId(null);
      setAnnouncement("All tasks and meetings cleared.");
    });
  }

  function handleSample() {
    setNotes(SAMPLE_NOTES);
    setMeetingTitle("");
    setError(null);
  }

  function handleEditNotes() {
    setError(null);
    if (!notes.trim() && activeMeeting) {
      setNotes(activeMeeting.rawNotes);
      setMeetingTitle(activeMeeting.title);
      setMeetingDate(activeMeeting.occurredOn);
    }
    setNotesOpen(true);
  }

  function handleCloseNotes() {
    setError(null);
    setNotesOpen(false);
  }

  function updateNotes(value: string) {
    setNotes(value);
    if (error) setError(null);
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-[1240px] items-center justify-between gap-4 px-5 py-2.5 sm:px-8 sm:py-3">
          <div className="flex min-w-0 flex-col gap-0.5 md:flex-row md:items-baseline md:gap-5">
            <span className="whitespace-nowrap font-serif text-lg font-medium leading-tight tracking-[-0.01em] text-ink">
              Meeting Action Tracker
            </span>
            <span className="truncate text-2xs text-muted md:text-xs">
              From meeting notes to owned, dated tasks.
            </span>
          </div>
          <ThemeToggle />
        </div>
      </header>

      {hydrated ? (
        <main className="mx-auto w-full max-w-[1240px] flex-1 space-y-5 px-5 py-6 sm:px-8 sm:py-8">
          <NotesPanel
            mode={showSlim ? "slim" : "expanded"}
            notes={notes}
            onNotesChange={updateNotes}
            title={meetingTitle}
            onTitleChange={setMeetingTitle}
            date={meetingDate}
            onDateChange={setMeetingDate}
            onExtract={() => void handleExtract()}
            onSample={handleSample}
            onEdit={handleEditNotes}
            onClose={hasTasks ? handleCloseNotes : undefined}
            busy={extracting}
            progressLabel={PROGRESS_LABELS[progressIndex]}
            error={error}
            slimTitle={slimTitle}
            slimDate={slimDate}
            slimTaskCount={slimTaskCount}
          />

          {activeMeeting?.insights && (
            <Summary
              meeting={activeMeeting}
              open={summaryOpen}
              onToggle={() => setSummaryOpen((v) => !v)}
            />
          )}

          <Board
            tasks={state.tasks}
            extracting={extracting}
            newTaskId={newTaskId}
            onNewTaskResolved={() => setNewTaskId(null)}
            onTaskChange={handleTaskChange}
            onTaskDelete={handleTaskDelete}
            onAddTask={handleAddTask}
            onAnnounce={announce}
            onClearAll={handleClearClick}
            clearConfirm={confirmClear}
          />
        </main>
      ) : (
        <main className="flex-1" aria-busy="true" />
      )}

      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      {deleted && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div
            role="status"
            className="animate-rise pointer-events-auto flex max-w-full items-center gap-3 rounded-md border border-line-strong bg-surface py-2 pl-3.5 pr-2 shadow-[0_4px_14px_rgba(34,29,24,0.14)]"
          >
            <span className="truncate text-sm text-ink">
              Deleted “{deleted.task.title.trim() || "Untitled task"}”
            </span>
            <button
              type="button"
              onClick={handleUndo}
              className="inline-flex h-8 shrink-0 items-center rounded-sm px-2.5 text-sm font-semibold text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-out hover:bg-surface-2 hover:decoration-ink max-md:h-11"
            >
              Undo
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
