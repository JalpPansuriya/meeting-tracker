"use client";

import { STATUS_LABEL, STATUS_ORDER } from "@/lib/types";
import type { Task, TaskStatus } from "@/lib/types";
import { TaskCard } from "./TaskCard";

interface BoardProps {
  tasks: Task[];
  onTaskChange: (id: string, patch: Partial<Task>) => void;
  onTaskDelete: (id: string) => void;
}

const COLUMN_STYLE: Record<TaskStatus, { dot: string; empty: string }> = {
  todo: {
    dot: "bg-stone-400",
    empty: "Extracted tasks land here as soon as notes are processed.",
  },
  in_progress: {
    dot: "bg-amber-500",
    empty: "Move a task here when work has started.",
  },
  done: {
    dot: "bg-emerald-500",
    empty: "Completed tasks collect here.",
  },
};

function sortForColumn(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.deadline && b.deadline && a.deadline !== b.deadline) {
      return a.deadline < b.deadline ? -1 : 1;
    }
    if (a.deadline && !b.deadline) return -1;
    if (!a.deadline && b.deadline) return 1;
    return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  });
}

export function Board({ tasks, onTaskChange, onTaskDelete }: BoardProps) {
  return (
    <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
      {STATUS_ORDER.map((status) => {
        const items = sortForColumn(tasks.filter((t) => t.status === status));
        const style = COLUMN_STYLE[status];
        return (
          <section
            key={status}
            aria-label={STATUS_LABEL[status]}
            className="flex min-h-[220px] flex-col rounded-2xl border border-stone-200/80 bg-stone-100/70 p-2.5"
          >
            <div className="mb-2 flex items-center gap-2 px-1.5 pt-1">
              <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                {STATUS_LABEL[status]}
              </h3>
              <span className="ml-auto rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-stone-500 ring-1 ring-stone-200">
                {items.length}
              </span>
            </div>

            <div className="flex flex-1 flex-col gap-2">
              {items.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-stone-300/80 px-4 py-6 text-center text-xs leading-relaxed text-stone-400">
                  {style.empty}
                </div>
              ) : (
                items.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onChange={onTaskChange}
                    onDelete={onTaskDelete}
                  />
                ))
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
