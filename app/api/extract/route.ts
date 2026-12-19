import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveDeadline } from "@/lib/deadline";
import { extractMeeting, ExtractionError } from "@/lib/gemini";
import type { ExtractResponse, Meeting, Task } from "@/lib/types";

const requestSchema = z.object({
  notes: z.string().trim().min(1, "Meeting notes are empty.").max(20_000, "Notes are too long (20,000 character limit)."),
  meetingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Meeting date must be YYYY-MM-DD."),
  meetingTitle: z.string().trim().max(200).optional(),
});

const NON_OWNERS = new Set([
  "tbd",
  "tba",
  "unknown",
  "unassigned",
  "none",
  "n/a",
  "na",
  "someone",
  "someone else",
  "team",
  "everyone",
  "all",
  "-",
]);

function cleanOwner(raw: string): string | null {
  const value = raw.replace(/^@+/, "").replace(/\s+/g, " ").trim();
  if (!value || NON_OWNERS.has(value.toLowerCase())) return null;
  return value.slice(0, 80);
}

function cleanTitle(raw: string): string | null {
  const value = raw.replace(/\s+/g, " ").trim().replace(/[.;,]+$/, "");
  if (!value) return null;
  return value.slice(0, 200);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be JSON." }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 },
    );
  }
  const { notes, meetingDate, meetingTitle } = parsed.data;

  let extraction;
  try {
    extraction = await extractMeeting({ notes, meetingDate });
  } catch (err) {
    if (err instanceof ExtractionError) {
      if (err.detail) console.error("[extract] provider error:", err.detail);
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    console.error("[extract] unexpected error:", err);
    return NextResponse.json(
      { error: "Unexpected server error while extracting your notes." },
      { status: 500 },
    );
  }

  const now = new Date().toISOString();
  const meetingId = randomUUID();

  const meeting: Meeting = {
    id: meetingId,
    title:
      meetingTitle?.trim() ||
      extraction.meeting_title ||
      `Meeting on ${meetingDate}`,
    occurredOn: meetingDate,
    rawNotes: notes,
    insights: {
      summary: extraction.summary,
      decisions: extraction.decisions.filter(Boolean),
      questions: extraction.questions.filter(Boolean),
      references: extraction.references.filter(Boolean),
    },
    createdAt: now,
  };

  const seen = new Set<string>();
  const tasks: Task[] = [];
  for (const item of extraction.tasks) {
    const title = cleanTitle(item.title);
    if (!title) continue;
    const owner = cleanOwner(item.owner);
    const key = `${title.toLowerCase()}|${(owner ?? "").toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const deadlineText = item.deadline_text.trim() || null;
    tasks.push({
      id: randomUUID(),
      meetingId,
      title,
      owner,
      deadline: resolveDeadline(deadlineText, meetingDate),
      deadlineText,
      status: "todo",
      confidence: item.confidence,
      sourceText: item.source_text.trim() || null,
      createdAt: now,
      updatedAt: now,
    });
  }

  const payload: ExtractResponse = { meeting, tasks };
  return NextResponse.json(payload);
}
