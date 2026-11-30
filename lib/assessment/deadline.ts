/**
 * What a student may do with an assignment right now. The database enforces the same rule
 * (public.homework_window_open and the submission trigger); this only decides what to show.
 * Deadlines are absolute instants (timestamptz), so time zones do not change the outcome.
 */
export type HomeworkWindow = "open" | "late-allowed" | "closed";

export function homeworkWindow(input: { dueDate: string | Date; allowLate: boolean | null | undefined; now?: Date }): HomeworkWindow {
  const due = input.dueDate instanceof Date ? input.dueDate : new Date(input.dueDate);
  const now = input.now ?? new Date();
  if (Number.isNaN(due.getTime())) return "open";
  if (now.getTime() <= due.getTime()) return "open";
  return input.allowLate === false ? "closed" : "late-allowed";
}
