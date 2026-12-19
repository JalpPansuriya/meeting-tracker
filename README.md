# Meeting Action Tracker

Turns raw meeting notes into owned, dated tasks and tracks them on a three-column board. Built for the TCULES AI Product Engineering internship build assessment.

## What it does

1. Paste meeting notes and pick the meeting date.
2. One LLM call extracts **tasks** (title, owner, deadline) plus a short **summary, decisions, open questions and references**.
3. Deadlines like "next Friday" or "25/12" are resolved into dates server-side, anchored to the meeting date.
4. Tasks land on a board — **To do / In progress / Completed** — where title, owner, deadline and status are editable inline.
5. Overdue tasks are flagged; low-confidence extractions carry a **Review** badge. Missing owners show as *Unassigned* and missing deadlines are left blank rather than guessed.

## Run locally

```bash
pnpm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
pnpm dev                     # http://localhost:3000
```

Production: `pnpm build && pnpm start`. On Vercel, set `GEMINI_API_KEY` in Project Settings → Environment Variables and redeploy.

## Architecture

```
Browser (paste panel → task board)
   │ POST /api/extract
   ▼
app/api/extract/route.ts   server-only
   1. validate request (Zod), cap at 20k chars
   2. lib/gemini.ts → gemini-2.5-flash, JSON responseSchema, temperature 0.2
   3. validate model output with Zod; one repair retry on failure
   4. canonicalise owner/title, dedupe, resolve deadline_text → date
   5. return meeting + tasks
   ▼
Browser persists via lib/repo.ts (TrackerRepository → localStorage today)
```

Files:

| Path | Role |
|---|---|
| `app/api/extract/route.ts` | Extraction endpoint, normalisation, error mapping |
| `lib/gemini.ts` | Gemini call, prompt, repair retry |
| `lib/schema.ts` | Zod schemas + Gemini `responseSchema` |
| `lib/deadline.ts` | Deterministic deadline phrase → `YYYY-MM-DD` resolver, overdue check |
| `lib/repo.ts` | `TrackerRepository` interface + localStorage implementation |
| `lib/types.ts` | Shared domain types |
| `components/Tracker.tsx` | Page state, capture form, persistence, summary |
| `components/Board.tsx` | Three status columns, sorting by deadline |
| `components/TaskCard.tsx` | Inline editing of all four fields, badges |
| `components/Summary.tsx` | Summary, decisions, questions, references, raw notes |

## Key decisions

- **Server-side deadline resolution.** The model returns the phrase (`deadline_text`) verbatim; `lib/deadline.ts` converts it to a date relative to the meeting date. Deterministic, testable, and stops the model inventing dates.
- **Null over guess.** `owner` and `deadline` are nullable in the data model. Placeholder owners ("TBD", "someone", "team") are normalised to `null`; unresolvable deadline phrases are surfaced to the user ("Notes say 'next sprint' — pick a date") instead of silently dropped or faked.
- **One LLM call, validated.** A single structured-output call keeps categories mutually consistent. The response is validated with Zod; one repair retry runs with the validation error attached. If both fail, the user gets a clear error and can add tasks manually.
- **Client notes survive failure.** The textarea is only cleared after a successful response, so nothing is lost if the API or model fails.
- **Persistence behind an interface.** `TrackerRepository` isolates storage. The deployed app uses localStorage — zero provisioning, instant deploy, works on any host. Replacing the implementation with server calls to Postgres (meetings, tasks, insights, note versions) requires no component changes.
- **Status dropdown, not drag-and-drop.** Guaranteed to work on/touch/keyboard, no extra dependency; state changes are still visualised as moving between columns.
- **Task fields are the first-class records.** Insights (summary, decisions, questions, references) are a bonus on the meeting, rendered in a collapsible card alongside the original notes.

## Known limits (honest scope)

- LocalStorage persistence is per-browser; nothing is shared between devices or users. There is no auth.
- Raw notes are saved inside the meeting record but there is no note editing or version history in this build.
- Reminders are represented as an overdue badge; no email/WhatsApp delivery.
- Extraction is capped at 20,000 characters per run.

## Scale path

Synchronous extraction is right for this size. It breaks first at two points: long notes exceeding a serverless timeout, and concurrent users saturating the LLM rate limit. Both are solved by writing a `jobs` row before responding and processing it through a queue (e.g. Vercel Queues / QStash / Inngest) with the client polling job status. With Postgres: index `tasks(meeting_id, status)` for the board and `tasks(deadline)` for a daily reminder cron that notifies before deadlines (not on completion). Keep an append-only `note_versions` table and a `user_edited` flag on tasks so re-extraction never overwrites fields a person changed.
