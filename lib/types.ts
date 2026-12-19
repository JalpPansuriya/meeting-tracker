export type TaskStatus = "todo" | "in_progress" | "done";

export type Confidence = "high" | "medium" | "low";

export interface Task {
  id: string;
  meetingId: string;
  title: string;
  owner: string | null;
  deadline: string | null;
  deadlineText: string | null;
  status: TaskStatus;
  confidence: Confidence;
  sourceText: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Insights {
  summary: string;
  decisions: string[];
  questions: string[];
  references: string[];
}

export interface Meeting {
  id: string;
  title: string;
  occurredOn: string;
  rawNotes: string;
  insights: Insights | null;
  createdAt: string;
}

export interface TrackerState {
  meetings: Meeting[];
  tasks: Task[];
}

export interface ExtractResponse {
  meeting: Meeting;
  tasks: Task[];
}

export const STATUS_ORDER: TaskStatus[] = ["todo", "in_progress", "done"];

export const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Completed",
};
