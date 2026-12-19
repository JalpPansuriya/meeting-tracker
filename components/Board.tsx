"use client";

import {
  DndContext,
  DragOverlay,
  PointerSensor,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useMemo, useRef, useState } from "react";
import { isOverdue } from "@/lib/deadline";
import { isDueThisWeek } from "@/lib/due";
import { STATUS_LABEL, STATUS_ORDER } from "@/lib/types";
import type { Task, TaskStatus } from "@/lib/types";
import { ChevronDownIcon, PlusIcon, SearchIcon } from "./icons";
import { LineArt } from "./LineArt";
import { TaskCard } from "./TaskCard";

interface BoardProps {
  tasks: Task[];
  extracting: boolean;
  newTaskId: string | null;
  onNewTaskResolved: () => void;
  onTaskChange: (id: string, patch: Partial<Task>) => void;
  onTaskDelete: (id: string) => void;
  onAddTask: () => void;
  onAnnounce: (message: string) => void;
  onClearAll: () => void;
  clearConfirm: boolean;
}

type DueFilter = "any" | "overdue" | "week";

const COLUMN_RULE: Record<TaskStatus, string> = {
  todo: "border-t-todo",
  in_progress: "border-t-progress",
  done: "border-t-done",
};

const EMPTY_COPY: Record<TaskStatus, { art: "todo" | "progress" | "done"; text: string }> = {
  todo: {
    art: "todo",
    text: "Nothing here yet. Paste your notes above and we’ll pull out who needs to do what, and by when.",
  },
  in_progress: {
    art: "progress",
    text: "Nothing in motion. Drag a task here when someone picks it up.",
  },
  done: {
    art: "done",
    text: "Nothing finished yet. Completed work settles here.",
  },
};

function sortForColumn(list: Task[], newTaskId: string | null): Task[] {
  return [...list].sort((a, b) => {
    if (a.id === newTaskId) return -1;
    if (b.id === newTaskId) return 1;
    if (a.deadline && b.deadline && a.deadline !== b.deadline) {
      return a.deadline < b.deadline ? -1 : 1;
    }
    if (a.deadline && !b.deadline) return -1;
    if (!a.deadline && b.deadline) return 1;
    return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  });
}

function SkeletonCard() {
  return (
    <div aria-hidden="true" className="rounded-md border border-line bg-surface p-3">
      <div className="animate-pulse-soft h-3 w-3/4 rounded-sm bg-surface-2" />
      <div className="mt-3 flex gap-2">
        <div className="animate-pulse-soft h-5 w-20 rounded-sm bg-surface-2" />
        <div className="animate-pulse-soft h-5 w-16 rounded-sm bg-surface-2" />
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  className = "",
  children,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`relative ${className}`}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full cursor-pointer appearance-none rounded-sm border border-line bg-surface pl-2.5 pr-7 text-xs text-ink-soft outline-offset-1 transition-colors duration-150 ease-out hover:border-line-strong max-md:h-11"
      >
        {children}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
    </label>
  );
}

interface ColumnProps {
  status: TaskStatus;
  items: Task[];
  newTaskId: string | null;
  showSkeleton: boolean;
  draggingFrom: TaskStatus | null;
  kbFrom: TaskStatus | null;
  kbTarget: TaskStatus | null;
  onTaskChange: (id: string, patch: Partial<Task>) => void;
  onTaskDelete: (id: string) => void;
  onAnnounce: (message: string) => void;
  onNewTaskResolved: () => void;
  onKeyboardDragChange: (taskId: string, target: TaskStatus | null) => void;
}

function Column({
  status,
  items,
  newTaskId,
  showSkeleton,
  draggingFrom,
  kbFrom,
  kbTarget,
  onTaskChange,
  onTaskDelete,
  onAnnounce,
  onNewTaskResolved,
  onKeyboardDragChange,
}: ColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${status}` });
  const dropActive =
    (isOver && draggingFrom !== null && draggingFrom !== status) ||
    (kbTarget === status && kbFrom !== null && kbFrom !== status);

  return (
    <section
      id={`column-${status}`}
      aria-label={STATUS_LABEL[status]}
      className="flex w-[calc(100vw-2.5rem)] shrink-0 snap-start flex-col sm:w-[calc(100vw-4rem)] md:w-auto"
    >
      <div className={`flex items-baseline justify-between gap-2 border-t-2 pt-2 ${COLUMN_RULE[status]}`}>
        <h3 className="text-2xs font-semibold uppercase tracking-[0.09em] text-ink-soft">
          {STATUS_LABEL[status]}
        </h3>
        <span className="text-xs tabular-nums text-muted">{items.length}</span>
      </div>

      <div
        ref={setNodeRef}
        className={`-mx-2 mt-1 flex min-h-[200px] flex-1 flex-col gap-2 rounded-sm px-2 py-2 transition-colors duration-150 ease-out ${
          dropActive ? "bg-surface-2" : ""
        }`}
      >
        {showSkeleton && status === "todo" ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 rounded-md border border-dashed border-line px-4 py-8 text-center">
            <LineArt variant={EMPTY_COPY[status].art} className="h-16 w-24 text-line-strong" />
            <p className="max-w-[27ch] text-xs leading-relaxed text-muted">
              {EMPTY_COPY[status].text}
            </p>
          </div>
        ) : (
          items.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onChange={onTaskChange}
              onDelete={onTaskDelete}
              onAnnounce={onAnnounce}
              autoFocusTitle={newTaskId === task.id}
              onNewResolved={onNewTaskResolved}
              onKeyboardDragChange={(target) => onKeyboardDragChange(task.id, target)}
            />
          ))
        )}
      </div>
    </section>
  );
}

export function Board({
  tasks,
  extracting,
  newTaskId,
  onNewTaskResolved,
  onTaskChange,
  onTaskDelete,
  onAddTask,
  onAnnounce,
  onClearAll,
  clearConfirm,
}: BoardProps) {
  const [search, setSearch] = useState("");
  const [ownerFilter, setOwnerFilter] = useState("all");
  const [dueFilter, setDueFilter] = useState<DueFilter>("any");
  const [activeDrag, setActiveDrag] = useState<{ id: string; status: TaskStatus } | null>(null);
  const [kbDrag, setKbDrag] = useState<{ taskId: string; target: TaskStatus } | null>(null);
  const [mobileTab, setMobileTab] = useState(0);

  const trackRef = useRef<HTMLDivElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const owners = useMemo(
    () =>
      Array.from(
        new Set(tasks.map((t) => t.owner).filter((o): o is string => Boolean(o))),
      ).sort((a, b) => a.localeCompare(b)),
    [tasks],
  );

  const query = search.trim().toLowerCase();

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (ownerFilter === "none" && t.owner) return false;
      if (ownerFilter !== "all" && ownerFilter !== "none" && t.owner !== ownerFilter) {
        return false;
      }
      if (dueFilter === "overdue" && !isOverdue(t.deadline, t.status)) return false;
      if (dueFilter === "week" && !isDueThisWeek(t.deadline)) return false;
      if (query) {
        const haystack = `${t.title} ${t.owner ?? ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [tasks, ownerFilter, dueFilter, query]);

  const counts = useMemo(() => {
    const base: Record<TaskStatus, number> = { todo: 0, in_progress: 0, done: 0 };
    for (const t of filtered) base[t.status] += 1;
    return base;
  }, [filtered]);

  const showSkeleton = extracting && tasks.length === 0;
  const showFilterEmpty = tasks.length > 0 && filtered.length === 0;
  const kbFrom = kbDrag
    ? (tasks.find((t) => t.id === kbDrag.taskId)?.status ?? null)
    : null;

  function clearFilters() {
    setSearch("");
    setOwnerFilter("all");
    setDueFilter("any");
  }

  function handleDragStart(event: DragStartEvent) {
    const id = String(event.active.id);
    const task = tasks.find((t) => t.id === id);
    if (task) setActiveDrag({ id, status: task.status });
  }

  function handleDragEnd(event: DragEndEvent) {
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : null;
    setActiveDrag(null);
    if (!overId || !overId.startsWith("col:")) return;
    const target = overId.slice(4) as TaskStatus;
    if (!STATUS_ORDER.includes(target)) return;
    const task = tasks.find((t) => t.id === activeId);
    if (!task || task.status === target) return;
    onTaskChange(activeId, { status: target });
    onAnnounce(
      `Moved “${task.title.trim() || "Untitled task"}” to ${STATUS_LABEL[target]}.`,
    );
  }

  function handleTrackScroll() {
    const el = trackRef.current;
    if (!el) return;
    const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    const x = el.scrollLeft + pad;
    let best = 0;
    let bestDist = Infinity;
    Array.from(el.children).forEach((child, i) => {
      const offset = (child as HTMLElement).offsetLeft;
      const dist = Math.abs(offset - x);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setMobileTab(best);
  }

  function scrollToColumn(index: number) {
    const el = trackRef.current;
    if (!el) return;
    const child = el.children[index] as HTMLElement | undefined;
    if (!child) return;
    const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: child.offsetLeft - pad, behavior: reduce ? "auto" : "smooth" });
    setMobileTab(index);
  }

  const activeTask = activeDrag ? tasks.find((t) => t.id === activeDrag.id) : null;

  return (
    <section aria-label="Task board" className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl font-medium tracking-[-0.01em] text-ink">
            Task board
          </h2>
          <p className="mt-0.5 hidden text-xs text-muted sm:block">
            Click a title or chip to edit. Drag a card, or use its handle, to change column.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {tasks.length > 0 && (
            <button
              type="button"
              onClick={onClearAll}
              aria-label={
                clearConfirm
                  ? "Click again to clear all meetings and tasks"
                  : "Clear all meetings and tasks"
              }
              className={`inline-flex h-10 items-center rounded-sm px-2 text-xs font-medium underline-offset-4 transition-colors duration-150 ease-out hover:text-ink hover:underline max-md:h-11 ${
                clearConfirm ? "text-ink underline decoration-line-strong" : "text-muted"
              }`}
            >
              {clearConfirm ? "Click again to clear" : "Clear all"}
            </button>
          )}
          <button
            type="button"
            onClick={onAddTask}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-sm border border-line bg-surface px-3 text-xs font-medium text-ink-soft transition-colors duration-150 ease-out hover:border-line-strong hover:text-ink max-md:h-11"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add task
          </button>
        </div>
      </div>

      {tasks.length > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Search tasks or owners</span>
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks or owners"
              maxLength={100}
              className="h-10 w-full rounded-sm border border-line bg-surface pl-8 pr-3 text-xs text-ink outline-offset-1 transition-colors duration-150 ease-out placeholder:text-muted hover:border-line-strong max-md:h-11"
            />
          </label>
          <div className="flex items-center gap-2">
            <FilterSelect
              label="Filter by owner"
              value={ownerFilter}
              onChange={setOwnerFilter}
              className="min-w-0 flex-1 sm:w-[148px] sm:flex-none"
            >
              <option value="all">All owners</option>
              <option value="none">Unassigned</option>
              {owners.map((owner) => (
                <option key={owner} value={owner}>
                  {owner}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect
              label="Filter by due date"
              value={dueFilter}
              onChange={(v) => setDueFilter(v as DueFilter)}
              className="min-w-0 flex-1 sm:w-[140px] sm:flex-none"
            >
              <option value="any">Any due date</option>
              <option value="overdue">Overdue</option>
              <option value="week">This week</option>
            </FilterSelect>
          </div>
        </div>
      )}

      {showFilterEmpty ? (
        <div className="flex flex-col items-center gap-3 rounded-md border border-dashed border-line px-4 py-12 text-center">
          <LineArt variant="filtered" className="h-16 w-24 text-line-strong" />
          <p className="max-w-[30ch] text-sm leading-relaxed text-muted">
            No tasks match these filters.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex min-h-9 items-center text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 transition-colors duration-150 ease-out hover:decoration-ink max-md:min-h-11"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveDrag(null)}
        >
          <div
            role="tablist"
            aria-label="Task columns"
            className="flex border-b border-line md:hidden"
          >
            {STATUS_ORDER.map((status, i) => (
              <button
                key={status}
                type="button"
                role="tab"
                id={`tab-${status}`}
                aria-selected={mobileTab === i}
                aria-controls={`column-${status}`}
                onClick={() => scrollToColumn(i)}
                className={`inline-flex h-11 flex-1 items-center justify-center gap-1.5 border-b-2 text-xs font-medium transition-colors duration-150 ease-out ${
                  mobileTab === i
                    ? "border-ink text-ink"
                    : "border-transparent text-muted hover:text-ink-soft"
                }`}
              >
                {STATUS_LABEL[status]}
                <span className="text-2xs tabular-nums text-muted">
                  {showSkeleton && status === "todo" ? "…" : counts[status]}
                </span>
              </button>
            ))}
          </div>

          <div
            ref={trackRef}
            onScroll={handleTrackScroll}
            className="no-scrollbar relative -mx-5 flex snap-x snap-mandatory gap-4 scroll-px-5 overflow-x-auto px-5 pb-1 sm:-mx-8 sm:scroll-px-8 sm:px-8 md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 md:pb-0"
          >
            {STATUS_ORDER.map((status) => (
              <Column
                key={status}
                status={status}
                items={sortForColumn(
                  filtered.filter((t) => t.status === status),
                  newTaskId,
                )}
                newTaskId={newTaskId}
                showSkeleton={showSkeleton}
                draggingFrom={activeDrag?.status ?? null}
                kbFrom={kbFrom}
                kbTarget={kbDrag?.target ?? null}
                onTaskChange={onTaskChange}
                onTaskDelete={onTaskDelete}
                onAnnounce={onAnnounce}
                onNewTaskResolved={onNewTaskResolved}
                onKeyboardDragChange={(taskId, target) =>
                  setKbDrag(target ? { taskId, target } : null)
                }
              />
            ))}
          </div>

          <DragOverlay dropAnimation={null}>
            {activeDrag && activeTask ? (
              <div className="w-64 rotate-[1deg] scale-[1.02] rounded-md border border-line-strong bg-surface px-3 py-2.5 opacity-95 shadow-[0_6px_16px_rgba(34,29,24,0.16)]">
                <p className="truncate text-sm font-medium text-ink">
                  {activeTask.title.trim() || "Untitled task"}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {STATUS_LABEL[activeDrag.status]}
                </p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <datalist id="mat-owners">
        {owners.map((owner) => (
          <option key={owner} value={owner} />
        ))}
      </datalist>
    </section>
  );
}
