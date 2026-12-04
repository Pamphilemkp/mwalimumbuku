"use client";

import { useState } from "react";
import { useSearchParams } from "@/src/lib/next-router";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { moduleTitle, useModuleActivities, useMyActivityProgress, type LcActivity } from "@/src/hooks/useLearning";
import { planSession } from "@/lib/learning/session";
import { NEXT_MODULE } from "@/lib/learning/recommend";
import SessionRunner from "@/src/components/learning/SessionRunner";
import { useLearningData } from "@/src/components/learning/learning-data";

/** Plays one practice session for a module (optionally one topic). The plan is fixed for the session. */
export default function LearnPlay() {
  const { tr, lang } = useLanguage();
  const [params] = useSearchParams();
  const slug = params.get("m");
  const topic = params.get("topic");
  const { data, catalog } = useLearningData();
  const activities = useModuleActivities(slug);
  const progress = useMyActivityProgress();
  const [round, setRound] = useState(0);

  if (catalog.isError || activities.isError) return <ErrorPanel onRetry={() => { void catalog.refetch(); void activities.refetch(); }} />;
  if (!data || activities.isLoading || progress.isLoading) return <ListSkeleton rows={3} />;
  const mod = data.views.find((v) => v.module.slug === slug)?.module;
  if (!mod || !activities.data) return <ErrorPanel message={tr("Cette activité n'existe pas.", "This activity does not exist.")} />;

  const nextSlug = NEXT_MODULE[mod.slug];
  const nextView = nextSlug ? data.views.find((v) => v.module.slug === nextSlug && v.total > 0) : undefined;

  return (
    <Round
      key={round}
      activities={activities.data}
      progress={progress.data ?? []}
      level={data.level}
      module={mod.slug}
      topic={topic}
      title={moduleTitle(mod, lang)}
      nextHref={nextView ? `/dashboard/learn/module?m=${nextView.module.slug}` : null}
      nextLabel={nextView ? moduleTitle(nextView.module, lang) : undefined}
      onAgain={async () => { await progress.refetch(); setRound((n) => n + 1); }}
    />
  );
}

type RoundProps = {
  activities: LcActivity[]; progress: { activity_id: string; attempts: number; best_stars: number }[]; level: string; module: string; topic: string | null;
  title: string; nextHref: string | null; nextLabel?: string; onAgain: () => void;
};

/** One round of exercises. The set is chosen once when the round starts, so answering never reshuffles the page. */
function Round({ activities, progress, level, module, topic, title, nextHref, nextLabel, onAgain }: RoundProps) {
  const [chosen] = useState(() => {
    const ids = planSession({ activities, progress, level, module, topic, size: 8 }).activities.map((a) => a.id);
    return ids.flatMap((id) => activities.find((a) => a.id === id) ?? []);
  });
  return (
    <SessionRunner
      activities={chosen}
      title={title}
      backHref={`/dashboard/learn/module?m=${module}`}
      nextHref={nextHref}
      nextLabel={nextLabel}
      onAgain={onAgain}
    />
  );
}
