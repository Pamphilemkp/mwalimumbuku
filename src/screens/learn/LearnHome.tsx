"use client";

import { Link } from "@/src/lib/next-router";
import { BookOpen, Gamepad2, HelpCircle, Settings2, Star } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { useDisplayName } from "@/src/hooks/useProfile";
import { ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import ModuleCard from "@/src/components/learning/ModuleCard";
import { reasonText } from "@/src/components/learning/reasons";
import { useLearningData } from "@/src/components/learning/learning-data";

export default function LearnHome() {
  const { tr, lang } = useLanguage();
  const name = useDisplayName("");
  const { data, catalog, level, progress } = useLearningData();

  if (catalog.isError) return <ErrorPanel message={tr("Impossible de charger le centre d'apprentissage. Vérifie ta connexion.", "Could not load the learning center. Check your connection.")} onRetry={() => void catalog.refetch()} />;
  if (!data) return <ListSkeleton rows={4} />;

  const levelInfo = data.levels.find((l) => l.code === data.level);
  const bySubject = (code: string) => data.views.filter((v) => v.module.subject_code === code);
  const recommended = data.recommendations.flatMap((r) => {
    if (r.type === "games") return [];
    const view = data.views.find((v) => v.module.slug === r.slug);
    return view ? [{ view, reason: reasonText(r, tr) }] : [];
  });
  const wantsGames = data.recommendations.some((r) => r.type === "games");

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="font-display text-3xl font-bold text-foreground">{tr("Centre d'apprentissage", "Learning center")}</h1>
        <p className="text-lg text-muted-foreground">
          {name ? tr(`Bonjour ${name} !`, `Hello ${name}!`) : tr("Bonjour !", "Hello!")} {tr("Choisis une activité et commence.", "Pick an activity and start.")}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link to="/dashboard/learn/preferences" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-3 font-medium">
            <Settings2 className="h-4 w-4" aria-hidden="true" /> {levelInfo ? (lang === "fr" ? levelInfo.name_fr : levelInfo.name_en) : data.level} · {tr("changer", "change")}
          </Link>
          <span className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 font-medium text-amber-800 dark:bg-amber-950/30 dark:text-amber-200" aria-label={`${data.stars} ${tr("étoiles", "stars")}`}>
            <Star className="h-4 w-4 fill-amber-400" aria-hidden="true" /> {data.stars}
          </span>
        </div>
      </header>

      {recommended.length > 0 ? (
        <section aria-labelledby="rec-title" className="space-y-3">
          <h2 id="rec-title" className="font-display text-xl font-semibold">{tr("Pour toi", "For you")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {recommended.map(({ view, reason }) => <ModuleCard key={view.module.slug} view={view} reason={reason} highlight />)}
            {wantsGames ? (
              <Link to="/dashboard/games" className="flex min-h-32 items-center gap-3 rounded-2xl border-2 border-primary/60 bg-primary/5 p-4">
                <Gamepad2 className="h-10 w-10 text-primary" aria-hidden="true" />
                <div><p className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{tr("Pour ta mémoire et ta concentration", "For your memory and focus")}</p><h3 className="font-display text-lg font-semibold">{tr("Jeux éducatifs", "Educational games")}</h3></div>
              </Link>
            ) : null}
          </div>
        </section>
      ) : null}

      {data.subjects.filter((s) => s.has_content).map((subject) => (
        <section key={subject.code} aria-labelledby={`s-${subject.code}`} className="space-y-3">
          <h2 id={`s-${subject.code}`} className="flex items-center gap-2 font-display text-xl font-semibold"><span aria-hidden="true">{subject.icon}</span> {lang === "fr" ? subject.name_fr : subject.name_en}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {bySubject(subject.code).map((view) => <ModuleCard key={view.module.slug} view={view} />)}
          </div>
        </section>
      ))}

      <section className="grid gap-3 sm:grid-cols-3" aria-label={tr("Autres espaces", "More")}>
        <Link to="/dashboard/learn/library" className="flex min-h-20 items-center gap-3 rounded-2xl border-2 border-border bg-card p-4"><BookOpen className="h-8 w-8 text-primary" aria-hidden="true" /><div><h3 className="font-display font-semibold">{tr("Bibliothèque de lecture", "Reading library")}</h3><p className="text-sm text-muted-foreground">{tr("Des histoires illustrées", "Illustrated stories")}</p></div></Link>
        <Link to="/dashboard/games" className="flex min-h-20 items-center gap-3 rounded-2xl border-2 border-border bg-card p-4"><Gamepad2 className="h-8 w-8 text-primary" aria-hidden="true" /><div><h3 className="font-display font-semibold">{tr("Jeux éducatifs", "Educational games")}</h3><p className="text-sm text-muted-foreground">{tr("Apprendre en s'amusant", "Learn by playing")}</p></div></Link>
        <Link to="/dashboard/learn/help" className="flex min-h-20 items-center gap-3 rounded-2xl border-2 border-border bg-card p-4"><HelpCircle className="h-8 w-8 text-primary" aria-hidden="true" /><div><h3 className="font-display font-semibold">{tr("Comment ça marche ?", "How does it work?")}</h3><p className="text-sm text-muted-foreground">{tr("Le guide de l'élève", "The student guide")}</p></div></Link>
      </section>

      {progress.isError || level.isError ? <p className="text-sm text-muted-foreground">{tr("Ta progression n'a pas pu être chargée. Les exercices restent disponibles.", "Your progress could not be loaded. The exercises are still available.")}</p> : null}
      <p className="text-center"><Button asChild variant="ghost" className="min-h-11"><Link to="/dashboard/learn/preferences">{tr("Choisir mes matières et mes objectifs", "Choose my subjects and goals")}</Link></Button></p>
    </div>
  );
}
