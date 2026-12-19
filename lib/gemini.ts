import { GEMINI_RESPONSE_SCHEMA, extractionSchema, type Extraction } from "./schema";

const DEFAULT_MODEL = "gemini-2.5-flash";

export class ExtractionError extends Error {
  constructor(
    message: string,
    readonly detail?: string,
  ) {
    super(message);
    this.name = "ExtractionError";
  }
}

const SYSTEM_INSTRUCTION = `You convert raw meeting notes into structured records for a task tracker.

Rules:
- Extract every action item as a task. An action item is a commitment someone makes to do something, including implicit ones ("Priya will update...", "Marcus to fix...").
- title: the action as a short imperative phrase, at most 14 words. Do not include the owner or deadline in the title.
- owner: the person responsible exactly as named in the notes. Copy the name as written. If the notes do not name an owner, or say TBD/TBA/unknown/someone/team, return an empty string. Never guess an owner.
- deadline_text: the deadline phrase exactly as written in the notes ("next Friday", "by Tuesday", "Jan 10", "EOD Friday"). Do not convert it to a date; it is resolved separately. If no deadline is mentioned, return an empty string. Never invent one.
- confidence: "high" when both the action and its owner are explicit; "medium" when one of title/owner/deadline is partly implied; "low" when the action itself is ambiguous.
- source_text: the exact sentence or fragment from the notes that contains the action item.
- decisions: statements the group decided or agreed on. Not tasks.
- questions: open questions raised but not answered.
- references: named documents, links, people, or resources mentioned as sources.
- summary: 2-3 sentences describing the meeting's purpose and outcome.
- meeting_title: a short title if the notes state one, otherwise an empty string.
- Never invent facts, names, or dates that are not in the notes. Empty arrays are fine.
- Return only JSON matching the schema.`;

function buildPrompt(notes: string, meetingDate: string, repair?: string): string {
  const meetDate = new Date(`${meetingDate}T00:00:00Z`);
  const weekday = Number.isNaN(meetDate.getTime())
    ? ""
    : meetDate.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  const lines = [
    `Meeting date: ${meetingDate}${weekday ? ` (${weekday})` : ""}.`,
    "Use this date only to understand relative phrases; still return deadline_text verbatim.",
    "",
    "Meeting notes:",
    notes,
  ];
  if (repair) {
    lines.push(
      "",
      "Your previous response was invalid. Fix the issue and return only valid JSON.",
      `Validation error: ${repair}`,
    );
  }
  return lines.join("\n");
}

async function callGemini(
  apiKey: string,
  model: string,
  notes: string,
  meetingDate: string,
  repair?: string,
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: "user", parts: [{ text: buildPrompt(notes, meetingDate, repair) }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: GEMINI_RESPONSE_SCHEMA,
          maxOutputTokens: 4096,
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : "network error";
    throw new ExtractionError(
      "Could not reach the extraction service. Check your connection and try again.",
      reason,
    );
  }

  const raw = await response.text();
  if (!response.ok) {
    let detail = raw.slice(0, 400);
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string } };
      if (parsed.error?.message) detail = parsed.error.message;
    } catch {
      // keep raw
    }
    if (response.status === 429) {
      throw new ExtractionError(
        "Extraction is rate limited right now. Wait a moment and try again.",
        detail,
      );
    }
    if (response.status === 401 || response.status === 403) {
      throw new ExtractionError(
        "The extraction service rejected the API key. Check GEMINI_API_KEY.",
        detail,
      );
    }
    throw new ExtractionError("The extraction service returned an error.", detail);
  }

  let parsed: {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    promptFeedback?: { blockReason?: string };
  };
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ExtractionError("The extraction service returned an unreadable response.");
  }

  if (parsed.promptFeedback?.blockReason) {
    throw new ExtractionError("The notes were blocked by the model's safety filter.");
  }
  const candidate = parsed.candidates?.[0];
  const text =
    candidate?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim() ?? "";

  if (!text) {
    throw new ExtractionError(
      candidate?.finishReason === "MAX_TOKENS"
        ? "The notes were too long to process in one pass. Try a shorter excerpt."
        : "The extraction service returned an empty response.",
    );
  }
  return text;
}

function parseAndValidate(rawText: string): { ok: true; data: Extraction } | { ok: false; issue: string } {
  let json: unknown;
  try {
    json = JSON.parse(rawText);
  } catch {
    return { ok: false, issue: "Response was not valid JSON." };
  }
  const result = extractionSchema.safeParse(json);
  if (!result.success) {
    const first = result.error.issues[0];
    return {
      ok: false,
      issue: first ? `${first.path.join(".") || "root"}: ${first.message}` : "Schema mismatch.",
    };
  }
  return { ok: true, data: result.data };
}

/**
 * One model call for extraction, plus at most one repair retry if the
 * response fails JSON parsing or schema validation.
 */
export async function extractMeeting(input: {
  notes: string;
  meetingDate: string;
}): Promise<Extraction> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new ExtractionError(
      "Extraction is not configured on the server (missing GEMINI_API_KEY).",
    );
  }
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  const first = await callGemini(apiKey, model, input.notes, input.meetingDate);
  const firstParsed = parseAndValidate(first);
  if (firstParsed.ok) return firstParsed.data;

  const second = await callGemini(
    apiKey,
    model,
    input.notes,
    input.meetingDate,
    firstParsed.issue,
  );
  const secondParsed = parseAndValidate(second);
  if (secondParsed.ok) return secondParsed.data;

  throw new ExtractionError(
    "The model returned an unusable result twice. Your notes are intact; add tasks manually or try again.",
  );
}
