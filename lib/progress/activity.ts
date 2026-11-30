/**
 * One chronological activity feed for a learner, built from stored records only: exercise
 * attempts, lessons opened, homework hand-ins (with grade and late status), badges and game XP.
 */
export type ActivityKind = "exercise" | "homework" | "badge" | "game" | "lesson";

export type ActivityItem = {
  id: string;
  kind: ActivityKind;
  at: string;
  title: string;
  /** Short status line, for example "Late" or the grade. Already translated by the caller. */
  detail?: string;
  points: number;
  tone: "good" | "bad" | "neutral" | "warning";
};

export type ActivitySources = {
  attempts: { id: string; created_at: string; is_correct: boolean; points_earned: number; question: string | null }[];
  homework: { id: string; created_at: string; is_late: boolean; status: string; grade: number | null; title: string | null }[];
  badges: { id: string; earned_at: string; name: string | null }[];
  games: { id: string; created_at: string; amount: number }[];
  lessons: { id: string; completed_at: string; title: string | null }[];
};

export type ActivityLabels = {
  exercise: string;
  homework: string;
  badge: string;
  game: string;
  lesson: string;
  late: string;
  graded: string;
  correct: string;
  incorrect: string;
  gameXp: string;
};

export function buildActivity(sources: ActivitySources, labels: ActivityLabels): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const row of sources.attempts) {
    items.push({
      id: `exercise-${row.id}`, kind: "exercise", at: row.created_at,
      title: row.question?.trim() || labels.exercise,
      detail: row.is_correct ? labels.correct : labels.incorrect,
      points: Math.max(0, row.points_earned), tone: row.is_correct ? "good" : "bad",
    });
  }
  for (const row of sources.homework) {
    const graded = row.status === "graded" && row.grade !== null;
    items.push({
      id: `homework-${row.id}`, kind: "homework", at: row.created_at,
      title: row.title?.trim() || labels.homework,
      detail: [graded ? `${labels.graded} ${row.grade}/100` : null, row.is_late ? labels.late : null].filter(Boolean).join(" · ") || undefined,
      points: 0, tone: row.is_late ? "warning" : graded ? "good" : "neutral",
    });
  }
  for (const row of sources.badges) {
    items.push({ id: `badge-${row.id}`, kind: "badge", at: row.earned_at, title: row.name?.trim() || labels.badge, points: 0, tone: "good" });
  }
  for (const row of sources.games) {
    if (row.amount <= 0) continue; // reversals and credits are not shown as achievements
    items.push({ id: `game-${row.id}`, kind: "game", at: row.created_at, title: labels.gameXp, points: row.amount, tone: "good" });
  }
  for (const row of sources.lessons) {
    items.push({ id: `lesson-${row.id}`, kind: "lesson", at: row.completed_at, title: row.title?.trim() || labels.lesson, points: 0, tone: "neutral" });
  }
  return items.filter((item) => !Number.isNaN(Date.parse(item.at))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

/** Groups newest-first items by local calendar day. `dayKey` is injectable for tests and time zones. */
export function groupByDay(items: ActivityItem[], dayKey: (iso: string) => string = (iso) => new Date(iso).toLocaleDateString("sv-SE")) {
  const groups: { day: string; items: ActivityItem[] }[] = [];
  for (const item of items) {
    const day = dayKey(item.at);
    const last = groups.at(-1);
    if (last && last.day === day) last.items.push(item);
    else groups.push({ day, items: [item] });
  }
  return groups;
}
