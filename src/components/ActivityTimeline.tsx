"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, isToday, isYesterday } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { Award, BookOpen, CheckCircle2, ClipboardCheck, Gamepad2, PenLine, XCircle, type LucideIcon } from "lucide-react";
import { supabase } from "@/src/integrations/supabase/client";
import { useAuth } from "@/src/hooks/useAuth";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { cn } from "@/src/lib/utils";
import { Button } from "@/src/components/ui/button";
import { EmptyState, QueryState } from "@/src/components/ui/loading";
import { buildActivity, groupByDay, type ActivityItem, type ActivityKind } from "@/lib/progress/activity";

const ICONS: Record<ActivityKind, LucideIcon> = { exercise: PenLine, homework: ClipboardCheck, badge: Award, game: Gamepad2, lesson: BookOpen };
const TONES: Record<ActivityItem["tone"], string> = {
  good: "bg-primary/10 text-primary",
  bad: "bg-destructive/10 text-destructive",
  warning: "bg-amber-500/15 text-amber-700",
  neutral: "bg-muted text-muted-foreground",
};
const PAGE = 15;

/** The learner's own history, read from the database: attempts, homework, badges, game XP, lessons. */
export default function ActivityTimeline() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const a = t.activity;
  const locale = lang === "fr" ? fr : enUS;
  const [filter, setFilter] = useState<ActivityKind | "all">("all");
  const [visible, setVisible] = useState(PAGE);

  const query = useQuery({
    queryKey: ["activity", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const id = user!.id;
      const [attempts, homework, badges, games, lessons] = await Promise.all([
        supabase.from("results").select("id, created_at, is_correct, points_earned, exercises(question)").eq("user_id", id).order("created_at", { ascending: false }).limit(100),
        supabase.from("homework_submissions").select("id, created_at, is_late, status, grade, assignments(title)").eq("user_id", id).order("created_at", { ascending: false }).limit(50),
        supabase.from("user_badges").select("id, earned_at, badges(name)").eq("user_id", id).order("earned_at", { ascending: false }).limit(50),
        supabase.from("reward_ledger").select("id, created_at, amount").eq("user_id", id).eq("kind", "game_xp").order("created_at", { ascending: false }).limit(50),
        supabase.from("lesson_progress").select("id, completed_at, lesson_id").eq("user_id", id).order("completed_at", { ascending: false }).limit(50),
      ]);
      const lessonIds = [...new Set((lessons.data ?? []).map((r) => r.lesson_id))];
      const titles = new Map<string, string>();
      if (lessonIds.length > 0) {
        const { data } = await supabase.from("lessons").select("id, title").in("id", lessonIds);
        for (const row of data ?? []) titles.set(row.id, row.title);
      }
      // The core history must load. The optional parts (game XP exists only after the games
      // migration) must not hide the rest if they fail.
      if (attempts.error) throw attempts.error;
      if (homework.error) throw homework.error;
      return buildActivity(
        {
          attempts: (attempts.data ?? []).map((r) => ({ id: r.id, created_at: r.created_at, is_correct: r.is_correct, points_earned: r.points_earned, question: r.exercises?.question ?? null })),
          homework: (homework.data ?? []).map((r) => ({ id: r.id, created_at: r.created_at, is_late: r.is_late, status: r.status, grade: r.grade, title: r.assignments?.title ?? null })),
          badges: (badges.data ?? []).map((r) => ({ id: r.id, earned_at: r.earned_at, name: r.badges?.name ?? null })),
          games: (games.data ?? []).map((r) => ({ id: r.id, created_at: r.created_at, amount: r.amount })),
          lessons: (lessons.data ?? []).map((r) => ({ id: r.id, completed_at: r.completed_at, title: titles.get(r.lesson_id) ?? null })),
        },
        { exercise: t.studentHome.exercise, homework: t.homework.title, badge: a.kinds.badge, game: a.kinds.game, lesson: a.kinds.lesson, late: t.homework.late, graded: a.graded, correct: t.exerciseUi.correct.replace(/[!.]/g, ""), incorrect: t.exerciseUi.incorrect.replace(/[!.]/g, ""), gameXp: a.gameXp },
      );
    },
  });

  const items = useMemo(() => (query.data ?? []).filter((item) => filter === "all" || item.kind === filter), [query.data, filter]);
  const groups = useMemo(() => groupByDay(items.slice(0, visible)), [items, visible]);
  const dayLabel = (day: string) => {
    const date = new Date(`${day}T12:00:00`);
    if (isToday(date)) return a.today;
    if (isYesterday(date)) return a.yesterday;
    return format(date, "EEEE d MMMM", { locale });
  };

  return (
    <section aria-labelledby="activity-heading" className="space-y-4">
      <h2 id="activity-heading" className="font-display text-xl font-semibold text-foreground">{a.title}</h2>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label={a.filters}>
        {(["all", "exercise", "homework", "badge", "game", "lesson"] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => { setFilter(kind); setVisible(PAGE); }}
            aria-pressed={filter === kind}
            className={cn("min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors", filter === kind ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground")}
          >
            {kind === "all" ? a.kinds.all : a.kinds[kind]}
          </button>
        ))}
      </div>

      <QueryState query={query} isEmpty={items.length === 0} empty={<EmptyState title={a.empty} hint={a.emptyHint} />}>
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.day}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{dayLabel(group.day)}</h3>
              <ol className="relative space-y-3 border-l border-border pl-5">
                {group.items.map((item) => {
                  const Icon = item.tone === "bad" ? XCircle : item.kind === "exercise" && item.tone === "good" ? CheckCircle2 : ICONS[item.kind];
                  return (
                    <li key={item.id} className="relative">
                      <span className={cn("absolute -left-[2.0625rem] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-background", TONES[item.tone])}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="break-words text-sm font-medium text-foreground">{item.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {a.kinds[item.kind]} · {format(new Date(item.at), "HH:mm", { locale })}{item.detail ? ` · ${item.detail}` : ""}
                          </p>
                        </div>
                        {item.points > 0 ? <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">+{item.points}</span> : null}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
          {items.length > visible ? (
            <Button variant="outline" className="h-11 w-full" onClick={() => setVisible((n) => n + PAGE)}>{a.more}</Button>
          ) : null}
        </div>
      </QueryState>
    </section>
  );
}
