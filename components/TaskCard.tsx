"use client";

import { useDraggable } from "@dnd-kit/core";
import { useEffect, useRef, useState } from "react";
import { formatDeadline, isOverdue } from "@/lib/deadline";
import { dueLabel, initials } from "@/lib/due";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/types";
import type { Task, TaskStatus } from "@/lib/types";
import { CheckIcon, ChevronDownIcon, GripIcon, TrashIcon } from "./icons";

type EditField = "title" | "owner" | "deadline" | null;

interface TaskCardProps {
  task: Task;
  onChange: (id: string, patch: Partial<Task>) => void;
  onDelete: (id: string) => void;
  onAnnounce: (message: string) => void;
  autoFocusTitle?: boolean;
  onNewResolved?: () => void;
  onKeyboardDragChange?: (target: TaskStatus | null) => void;
}

const CONFIDENCE_TITLE = {
  high: "High confidence extraction",
  medium: "Medium confidence extraction — worth a glance",
  low: "Low confidence extraction — check against the notes",
} as const;

export function TaskCard({
  task,
  onChange,
  onDelete,
  onAnnounce,
  autoFocusTitle = false,
  onNewResolved,
  onKeyboardDragChange,
}: TaskCardProps) {
  const [editing, setEditing] = useState<EditField>(autoFocusTitle ? "title" : null);
  const [draft, setDraft] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [kbTarget, setKbTarget] = useState<TaskStatus | null>(null);

  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    data: { status: task.status },
  });

  useEffect(() => {
    return () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
    };
  }, []);

  function markSaved() {
    setSaved(true);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 1400);
  }

  const done = task.status === "done";
  const overdue = isOverdue(task.deadline, task.status);
  const title = task.title.trim();
  const displayTitle = title || "Untitled task";

  // ---- title ----
  function startTitle() {
    setDraft(task.title);
    setEditing("title");
  }

  function commitTitle() {
    const clean = draft.replace(/\s+/g, " ").trim();
    if (!clean) {
      if (autoFocusTitle && !task.title.trim()) {
        setEditing(null);
        onDelete(task.id);
        onNewResolved?.();
        return;
      }
      setEditing(null);
      return;
    }
    if (clean !== task.title) {
      onChange(task.id, { title: clean });
      markSaved();
    }
    setEditing(null);
    if (autoFocusTitle) onNewResolved?.();
  }

  function cancelTitle() {
    setEditing(null);
    if (autoFocusTitle && !task.title.trim()) {
      onDelete(task.id);
      onNewResolved?.();
    }
  }

  // ---- owner ----
  function startOwner() {
    setDraft(task.owner ?? "");
    setEditing("owner");
  }

  function commitOwner() {
    const clean = draft.trim().replace(/\s+/g, " ");
    const next = clean || null;
    if (next !== task.owner) {
      onChange(task.id, { owner: next });
      markSaved();
    }
    setEditing(null);
  }

  // ---- deadline ----
  function commitDeadline(value: string) {
    const next = value || null;
    if (next !== task.deadline) {
      onChange(task.id, { deadline: next, deadlineText: null });
      markSaved();
    }
  }

  // ---- keyboard move mode on the drag handle ----
  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (!kbTarget) {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setKbTarget(task.status);
        onKeyboardDragChange?.(task.status);
        onAnnounce(
          `Picked up “${displayTitle}”. Use left and right arrow keys to choose a column, Enter to drop, Escape to cancel.`,
        );
      }
      return;
    }

    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      const step = e.key === "ArrowLeft" ? -1 : 1;
      const index = Math.max(
        0,
        Math.min(STATUS_ORDER.length - 1, STATUS_ORDER.indexOf(kbTarget) + step),
      );
      const next = STATUS_ORDER[index];
      setKbTarget(next);
      onKeyboardDragChange?.(next);
      onAnnounce(`${STATUS_LABEL[next]} column. Press Enter to drop.`);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = kbTarget;
      setKbTarget(null);
      onKeyboardDragChange?.(null);
      if (target !== task.status) {
        onChange(task.id, { status: target });
        onAnnounce(`Moved “${displayTitle}” to ${STATUS_LABEL[target]}.`);
      } else {
        onAnnounce(`Dropped “${displayTitle}” in ${STATUS_LABEL[target]}.`);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setKbTarget(null);
      onKeyboardDragChange?.(null);
      onAnnounce("Move cancelled.");
    }
  }

  const deadlineLabel = task.deadline
    ? done
      ? formatDeadline(task.deadline) || task.deadline
      : dueLabel(task.deadline)
    : null;

  return (
    <article
      ref={setNodeRef}
      className={`group relative rounded-md border bg-surface transition-[border-color,opacity] duration-150 ease-out ${
        isDragging ? "opacity-40" : ""
      } ${
        kbTarget
          ? "border-accent outline outline-2 outline-accent outline-offset-1"
          : expanded
            ? "border-line-strong"
            : "border-line hover:border-line-strong"
      }`}
    >
      <div className="flex items-start gap-1 px-2 pt-2">
        <button
          type="button"
          {...attributes}
          {...listeners}
          onKeyDown={handleKeyDown}
          aria-label={`Move task “${displayTitle}”. Press Space to pick up with the keyboard.`}
          title="Drag to move, or press Space to move with the keyboard"
          className="relative mt-0.5 inline-flex h-7 w-5 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-faint opacity-0 transition-[opacity,color] duration-150 ease-out after:absolute after:-inset-2.5 after:content-[''] hover:text-muted focus-visible:opacity-100 active:cursor-grabbing group-focus-within:opacity-100 group-hover:opacity-100 max-md:opacity-60"
        >
          <GripIcon />
        </button>

        <div className="min-w-0 flex-1">
          {editing === "title" ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  commitTitle();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  cancelTitle();
                }
              }}
              placeholder="Describe the task…"
              aria-label="Task title"
              maxLength={200}
              className="-ml-1 w-[calc(100%+0.25rem)] rounded-sm bg-surface-2 px-1.5 py-0.5 text-sm font-medium leading-snug text-ink outline-offset-1 placeholder:font-normal placeholder:text-muted"
            />
          ) : (
            <button
              type="button"
              onClick={startTitle}
              title="Click to edit the title"
              className={`-mx-1 block w-[calc(100%+0.5rem)] truncate rounded-sm px-1 py-0.5 text-left text-sm font-medium leading-snug transition-colors duration-150 ease-out hover:bg-surface-2 ${
                done ? "text-muted line-through decoration-line-strong" : "text-ink"
              }`}
            >
              {displayTitle}
            </button>
          )}
        </div>

        {saved && (
          <span
            role="status"
            className="animate-fade inline-flex shrink-0 items-center gap-1 px-1 pt-1 text-2xs font-medium text-done"
          >
            <CheckIcon className="h-3 w-3" />
            Saved
          </span>
        )}

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-label={expanded ? `Hide details for “${displayTitle}”` : `Show details for “${displayTitle}”`}
          className="relative -mr-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-faint transition-colors duration-150 ease-out after:absolute after:-inset-2.5 after:content-[''] hover:bg-surface-2 hover:text-ink max-md:after:content-['']"
        >
          <ChevronDownIcon
            className={`h-3.5 w-3.5 transition-transform duration-150 ease-out ${expanded ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pb-2.5 pl-8 pr-2 pt-1.5">
        {editing === "owner" ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitOwner}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitOwner();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setEditing(null);
              }
            }}
            list="mat-owners"
            aria-label="Task owner"
            placeholder="Owner name"
            maxLength={80}
            className="h-8 w-36 rounded-sm border border-line bg-surface px-1.5 text-xs text-ink outline-offset-1 placeholder:text-muted max-md:h-11"
          />
        ) : (
          <button
            type="button"
            onClick={startOwner}
            aria-label={
              task.owner ? `Owner: ${task.owner}. Click to change.` : "No owner. Assign an owner."
            }
            className={`inline-flex min-h-8 items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs transition-colors duration-150 ease-out max-md:min-h-11 ${
              task.owner
                ? "border-line bg-surface text-ink-soft hover:border-line-strong"
                : "border-dashed border-line-strong text-muted hover:text-ink"
            }`}
          >
            {task.owner ? (
              <>
                <span
                  aria-hidden="true"
                  className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[10px] font-semibold leading-none text-ink-soft"
                >
                  {initials(task.owner)}
                </span>
                <span className="max-w-[110px] truncate">{task.owner}</span>
              </>
            ) : (
              "Assign owner"
            )}
          </button>
        )}

        {editing === "deadline" ? (
          <input
            autoFocus
            type="date"
            value={task.deadline ?? ""}
            onChange={(e) => commitDeadline(e.target.value)}
            onBlur={() => setEditing(null)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                setEditing(null);
              } else if (e.key === "Escape") {
                e.preventDefault();
                setEditing(null);
              }
            }}
            aria-label="Task deadline"
            className="h-8 rounded-sm border border-line bg-surface px-1.5 text-xs tabular-nums text-ink-soft outline-offset-1 max-md:h-11"
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing("deadline")}
            title={
              task.deadlineText
                ? `From notes: “${task.deadlineText}”`
                : task.deadline
                  ? `Deadline: ${task.deadline}`
                  : "No deadline mentioned"
            }
            aria-label={
              task.deadline
                ? `Deadline: ${deadlineLabel}. Click to change.`
                : "No deadline. Add a deadline."
            }
            className={`inline-flex min-h-8 items-center rounded-sm border px-1.5 py-0.5 text-xs tabular-nums transition-colors duration-150 ease-out max-md:min-h-11 ${
              overdue
                ? "border-accent bg-tint-danger text-accent"
                : task.deadline
                  ? "border-line bg-surface text-ink-soft hover:border-line-strong"
                  : "border-dashed border-line-strong text-muted hover:text-ink"
            }`}
          >
            {deadlineLabel ?? "Add date"}
          </button>
        )}

        <span
          title={CONFIDENCE_TITLE[task.confidence]}
          className="ml-auto inline-flex h-6 w-6 shrink-0 items-center justify-center"
        >
          <span
            aria-hidden="true"
            className={`block h-1.5 w-1.5 rounded-full ${
              task.confidence === "high"
                ? "bg-ink-soft"
                : task.confidence === "medium"
                  ? "bg-faint"
                  : "border border-faint bg-transparent"
            }`}
          />
          <span className="sr-only">{CONFIDENCE_TITLE[task.confidence]}</span>
        </span>
      </div>

      {expanded && (
        <div className="animate-fade border-t border-line px-3 pb-3 pt-2.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label className="flex items-center gap-2 text-2xs uppercase tracking-[0.08em] text-muted">
              Status
              <span className="relative">
                <select
                  value={task.status}
                  onChange={(e) => {
                    const next = e.target.value as TaskStatus;
                    if (next !== task.status) {
                      onChange(task.id, { status: next });
                      onAnnounce(`Moved “${displayTitle}” to ${STATUS_LABEL[next]}.`);
                    }
                  }}
                  aria-label={`Status for “${displayTitle}”`}
                  className="h-8 min-w-[118px] cursor-pointer appearance-none rounded-sm border border-line bg-surface pl-2 pr-6 text-xs text-ink-soft outline-offset-1 transition-colors duration-150 ease-out hover:border-line-strong max-md:h-11"
                >
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon className="pointer-events-none absolute right-1.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted" />
              </span>
            </label>

            <button
              type="button"
              onClick={() => onDelete(task.id)}
              className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-sm px-2 text-xs text-muted transition-colors duration-150 ease-out hover:bg-tint-danger hover:text-ink max-md:h-11"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Delete
            </button>
          </div>

          {task.sourceText && (
            <p className="mt-2.5 border-l-2 border-line-strong pl-2.5 text-xs italic leading-relaxed text-muted">
              “{task.sourceText}”
            </p>
          )}

          {task.deadlineText && !task.deadline && (
            <p className="mt-2 text-xs leading-relaxed text-progress">
              Notes say “{task.deadlineText}” — pick a date above to make it trackable.
            </p>
          )}
        </div>
      )}
    </article>
  );
}
