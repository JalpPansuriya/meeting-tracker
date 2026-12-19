import { z } from "zod";

export const CONFIDENCE_VALUES = ["high", "medium", "low"] as const;

export const extractedTaskSchema = z.object({
  title: z.string().trim().min(1),
  owner: z.string().trim().default(""),
  deadline_text: z.string().trim().default(""),
  confidence: z.enum(CONFIDENCE_VALUES).default("medium"),
  source_text: z.string().trim().default(""),
});

export const extractionSchema = z.object({
  meeting_title: z.string().trim().default(""),
  summary: z.string().trim().default(""),
  tasks: z.array(extractedTaskSchema).default([]),
  decisions: z.array(z.string().trim()).default([]),
  questions: z.array(z.string().trim()).default([]),
  references: z.array(z.string().trim()).default([]),
});

export type Extraction = z.infer<typeof extractionSchema>;

/**
 * Gemini structured-output schema. Kept in sync with the Zod schema above
 * by shape; Zod remains the validating authority on the way back in.
 * Gemini rejects nullable fields in responseSchema, so absent values are
 * requested as empty strings and converted to null on the server.
 */
export const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    meeting_title: { type: "STRING" },
    summary: { type: "STRING" },
    tasks: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          owner: { type: "STRING" },
          deadline_text: { type: "STRING" },
          confidence: { type: "STRING", enum: ["high", "medium", "low"] },
          source_text: { type: "STRING" },
        },
        required: ["title", "owner", "deadline_text", "confidence", "source_text"],
      },
    },
    decisions: { type: "ARRAY", items: { type: "STRING" } },
    questions: { type: "ARRAY", items: { type: "STRING" } },
    references: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: [
    "meeting_title",
    "summary",
    "tasks",
    "decisions",
    "questions",
    "references",
  ],
} as const;
