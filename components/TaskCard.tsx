"use client";

import { isOverdue } from "@/lib/deadline";
import type { Task, TaskStatus } from "@/lib/types";

interface TaskCardProps {
  task: Task;
  onChange: (id: string, patch: Partial<Task>) => void;
  onDelete: (id: string) => void;
}

const STATUS_OPTIONS: Array<{ value: TaskStatus; label: string }> = [
  { value: "todo", label: "To do" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Completed" },
];

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-3.5 w-3.5" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}

export function TaskCard({ task, onChange, onDelete }: TaskCardProps) {
  const overdue = isOverdue(task.deadline, task.status);
  const done = task.status === "done";
  const unresolved = Boolean(task.deadlineText) && !task.deadline;

  const set = (patch: Partial<Task>) => onChange(task.id, patch);

  return (
    <article
      title={task.sourceText ? `From notes: “${task.sourceText}”` : undefined}
      className={`group rounded-xl border bg-white p-3 shadow-[0_1px_2px_rgba(28,25,23,0.04)] transition hover:shadow-md ${
        overdue ? "border-red-200" : "border-stone-200"
      }`}
    >
      <div className="flex items-start gap-1">
        <input
          value={task.title}
          onChange={(e) => set({ title: e.target.value })}
          placeholder="Describe the task…"
          aria-label="Task title"
          className={`min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 text-sm font-medium leading-snug outline-none transition placeholder:font-normal placeholder:text-stone-400 focus:bg-stone-50 ${
            done ? "text-stone-400 line-through" : "text-stone-900"
          }`}
        />
        <button
          type="button"
          onClick={() => onDelete(task.id)}
          aria-label="Delete task"
          className="mt-0.5 rounded-md p-1 text-stone-300 opacity-60 transition hover:bg-red-50 hover:text-red-500 focus:opacity-100 group-hover:opacity-100"
        >
          <TrashIcon />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-2 gap-1.5">
        <label>
          <span className="sr-only">Owner</span>
          <input
            value={task.owner ?? ""}
            onChange={(e) => set({ owner: e.target.value.length === 0 ? null : e.target.value })}
            onBlur={(e) => set({ owner: e.target.value.trim() || null })}
            placeholder="Unassigned"
            className={`w-full rounded-md border px-2 py-1 text-xs outline-none transition focus:border-indigo-400 focus:bg-white ${
              task.owner
                ? "border-stone-200 bg-stone-50 text-stone-700"
                : "border-dashed border-stone-300 bg-white text-stone-400"
            }`}
          />
        </label>
        <label>
          <span className="sr-only">Deadline</span>
          <input
            type="date"
            value={task.deadline ?? ""}
            onChange={(e) =>
              set({ deadline: e.target.value || null, deadlineText: null })
            }
            aria-invalid={overdue}
            className={`w-full rounded-md border px-2 py-[5px] text-xs outline-none transition focus:border-indigo-400 focus:bg-white ${
              overdue
                ? "border-red-200 bg-red-50/60 text-red-700"
                : task.deadline
                  ? "border-stone-200 bg-stone-50 text-stone-700"
                  : "border-dashed border-stone-300 bg-white text-stone-400"
            }`}
          />
        </label>
      </div>

      {unresolved && (
        <p className="mt-1.5 px-0.5 text-[11px] leading-snug text-amber-700">
          Notes say “{task.deadlineText}” — pick a date to make it trackable.
        </p>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        <select
          value={task.status}
          onChange={(e) => set({ status: e.target.value as TaskStatus })}
          aria-label="Task status"
          className="cursor-pointer rounded-md border border-stone-200 bg-white px-1.5 py-1 text-[11px] font-medium text-stone-600 outline-none transition focus:border-indigo-400"
        >
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1.5">
          {overdue && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-red-600">
              Overdue
            </span>
          )}
          {task.confidence === "low" && !done && (
            <span
              title="Low-confidence extraction — check this task against the notes."
              className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-700"
            >
              Review
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
