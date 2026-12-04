"use client";

import { Link } from "@/src/lib/next-router";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { EmptyState, ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { useStories, useStoryProgress } from "@/src/hooks/useLearning";

/** The reading library: illustrated stories grouped by reading level, with each story's progress. */
export default function LearnLibrary() {
  const { tr } = useLanguage();
  const stories = useStories();
  const progress = useStoryProgress();
  if (stories.isError) return <ErrorPanel onRetry={() => void stories.refetch()} />;
  if (stories.isLoading) return <ListSkeleton rows={4} />;
  const done = new Map((progress.data ?? []).map((p) => [p.story_slug, p]));
  const levels = [...new Set((stories.data ?? []).map((s) => s.reading_level))].sort();
  return (
    <div className="space-y-8">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <header>
        <h1 className="font-display text-3xl font-bold">{tr("Bibliothèque de lecture", "Reading library")}</h1>
        <p className="mt-1 text-lg text-muted-foreground">{tr("Choisis une histoire et lis-la page après page.", "Pick a story and read it page by page.")}</p>
      </header>
      {levels.length === 0 ? <EmptyState title={tr("Les histoires arrivent bientôt.", "Stories are coming soon.")} hint={tr("Elles sont relues avant d'être publiées.", "They are reviewed before they are published.")} /> : null}
      {levels.map((level) => (
        <section key={level} aria-labelledby={`lv-${level}`} className="space-y-3">
          <h2 id={`lv-${level}`} className="font-display text-xl font-semibold">{tr(`Niveau de lecture ${level}`, `Reading level ${level}`)}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {(stories.data ?? []).filter((s) => s.reading_level === level).map((story) => {
              const p = done.get(story.slug);
              return (
                <Link key={story.slug} to={`/dashboard/learn/library/read?s=${story.slug}`} className="flex min-h-28 items-center gap-4 rounded-2xl border-2 border-border bg-card p-4 hover:border-primary">
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-4xl" aria-hidden="true">{story.cover}</span>
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold leading-tight">{story.title_fr}</h3>
                    <p className="line-clamp-2 text-sm text-muted-foreground">{story.summary_fr}</p>
                    {p?.completed_at ? <p className="mt-1 flex items-center gap-1 text-sm font-medium text-primary"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {tr("Lue", "Read")}</p> : p ? <p className="mt-1 text-sm text-muted-foreground">{tr(`Page ${p.last_page} lue`, `Page ${p.last_page} read`)}</p> : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
