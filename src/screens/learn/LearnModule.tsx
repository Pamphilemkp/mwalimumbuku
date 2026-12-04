"use client";

import { useMemo } from "react";
import { Link, useSearchParams } from "@/src/lib/next-router";
import { ArrowLeft, Play } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { moduleObjective, moduleTitle, useModuleActivities } from "@/src/hooks/useLearning";
import { allowedLevels } from "@/lib/learning/levels";
import { useLearningData } from "@/src/components/learning/learning-data";

/** One module: what it teaches, which topics it has, and a large "Start" button. */
export default function LearnModule() {
  const { tr, lang } = useLanguage();
  const [params] = useSearchParams();
  const slug = params.get("m");
  const { data, catalog } = useLearningData();
  const activities = useModuleActivities(slug);

  const topics = useMemo(() => {
    const allowed = new Set(allowedLevels(data?.level ?? "N1"));
    const counts = new Map<string, number>();
    for (const a of activities.data ?? []) if (allowed.has(a.level_code) || (activities.data ?? []).every((x) => !allowed.has(x.level_code))) counts.set(a.topic, (counts.get(a.topic) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "fr", { numeric: true }));
  }, [activities.data, data?.level]);

  if (catalog.isError || activities.isError) return <ErrorPanel onRetry={() => { void catalog.refetch(); void activities.refetch(); }} />;
  if (!data || activities.isLoading) return <ListSkeleton rows={3} />;
  const view = data.views.find((v) => v.module.slug === slug);
  if (!view) return <ErrorPanel message={tr("Cette activité n'existe pas.", "This activity does not exist.")} />;
  const { module } = view;
  const showTopics = topics.length > 1 && topics.length <= 24;

  return (
    <div className="space-y-6">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <header className="flex items-start gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-4xl" aria-hidden="true">{module.icon}</span>
        <div>
          <h1 className="font-display text-3xl font-bold">{moduleTitle(module, lang)}</h1>
          <p className="mt-1 text-lg text-muted-foreground">{moduleObjective(module, lang)}</p>
        </div>
      </header>
      {view.total === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">{tr("Les exercices de cette activité sont en cours de relecture. Reviens bientôt !", "The exercises for this activity are being reviewed. Come back soon!")}</p>
      ) : (
        <>
          <Button asChild className="h-14 w-full gap-2 text-lg sm:w-auto sm:px-10"><Link to={`/dashboard/learn/play?m=${module.slug}`}><Play className="h-5 w-5" /> {tr("Commencer", "Start")}</Link></Button>
          {view.usable === 0 ? <p className="text-sm text-muted-foreground">{tr("Ces exercices sont pour un autre niveau : tu peux quand même les essayer.", "These exercises are for another level: you can still try them.")}</p> : null}
          {showTopics ? (
            <section aria-labelledby="topics" className="space-y-3">
              <h2 id="topics" className="font-display text-xl font-semibold">{module.slug === "math-tables" ? tr("Choisir une table", "Choose a table") : tr("Choisir un thème", "Choose a topic")}</h2>
              <div className="flex flex-wrap gap-2">
                {topics.map(([topic, count]) => (
                  <Link key={topic} to={`/dashboard/learn/play?m=${module.slug}&topic=${encodeURIComponent(topic)}`} className="inline-flex min-h-11 items-center rounded-full border-2 border-border bg-card px-4 text-sm font-medium hover:border-primary">
                    {topic} <span className="ml-1.5 text-muted-foreground">({count})</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
