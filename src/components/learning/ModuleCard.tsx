"use client";

import { Link } from "@/src/lib/next-router";
import { ArrowRight, Star } from "lucide-react";
import { Progress } from "@/src/components/ui/progress";
import { cn } from "@/src/lib/utils";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { moduleObjective, moduleTitle } from "@/src/hooks/useLearning";
import type { ModuleView } from "@/src/components/learning/learning-data";

/** One module as a large, touch-friendly card with the student's progress. */
export default function ModuleCard({ view, highlight, reason }: { view: ModuleView; highlight?: boolean; reason?: string }) {
  const { tr, lang } = useLanguage();
  const { module, usable, total, progress, coverage } = view;
  const mastered = progress?.mastered ?? 0;
  return (
    <Link
      to={`/dashboard/learn/module?m=${module.slug}`}
      className={cn("group flex min-h-32 flex-col gap-2 rounded-2xl border-2 bg-card p-4 transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary", highlight ? "border-primary/60 bg-primary/5" : "border-border")}
    >
      {reason ? <span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{reason}</span> : null}
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-2xl" aria-hidden="true">{module.icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-semibold leading-tight text-foreground">{moduleTitle(module, lang)}</h3>
          <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{moduleObjective(module, lang)}</p>
        </div>
        <ArrowRight className="mt-1 h-5 w-5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
      {total === 0 ? (
        <p className="text-xs text-muted-foreground">{tr("Bientôt disponible", "Coming soon")}</p>
      ) : (
        <div className="mt-auto space-y-1">
          <Progress value={coverage * 100} className="h-2" aria-label={tr("Progression", "Progress")} />
          <p className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{usable > 0 ? tr(`${mastered} réussi(s) sur ${usable}`, `${mastered} solved of ${usable}`) : tr(`${total} exercice(s) à d'autres niveaux`, `${total} exercise(s) at other levels`)}</span>
            {progress && progress.stars > 0 ? <span className="flex items-center gap-0.5 font-medium text-amber-600"><Star className="h-3.5 w-3.5 fill-amber-400" aria-hidden="true" />{progress.stars}</span> : null}
          </p>
        </div>
      )}
    </Link>
  );
}
