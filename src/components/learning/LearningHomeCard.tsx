"use client";

import { Link } from "@/src/lib/next-router";
import { BookOpen, Calculator, Settings2, Sparkles, Star } from "lucide-react";
import { useLanguage } from "@/src/i18n/LanguageContext";
import ModuleCard from "@/src/components/learning/ModuleCard";
import { reasonText } from "@/src/components/learning/reasons";
import { useLearningData } from "@/src/components/learning/learning-data";

/**
 * The first thing a student sees: reading and mathematics one tap away, the next recommended
 * activities, stars and the level. Nothing has to be filled in before the exercises are open.
 */
export default function LearningHomeCard() {
  const { tr, lang } = useLanguage();
  const { data, catalog, prefs } = useLearningData();
  if (catalog.isError) return null; // the rest of the dashboard stays usable
  if (!data) return <div className="h-48 animate-pulse rounded-3xl bg-muted/50" aria-hidden="true" />;

  const first = (subject: string) => {
    const withContent = data.views.filter((v) => v.module.subject_code === subject && v.total > 0);
    const rec = data.recommendations.find((r) => r.type === "module" && withContent.some((v) => v.module.slug === r.slug) && data.views.find((v) => v.module.slug === r.slug)?.module.subject_code === subject);
    const slug = rec?.type === "module" ? rec.slug : withContent.find((v) => v.usable > 0)?.module.slug ?? withContent[0]?.module.slug;
    return slug ? `/dashboard/learn/module?m=${slug}` : "/dashboard/learn";
  };
  const levelInfo = data.levels.find((l) => l.code === data.level);
  const top = data.recommendations.flatMap((r) => {
    if (r.type !== "module") return [];
    const view = data.views.find((v) => v.module.slug === r.slug);
    return view ? [{ view, reason: reasonText(r, tr) }] : [];
  }).slice(0, 2);
  const askPrefs = prefs.isSuccess && !prefs.data;

  return (
    <section aria-labelledby="learn-card" className="space-y-4 rounded-3xl border-2 border-primary/30 bg-gradient-to-br from-primary/10 to-transparent p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="learn-card" className="flex items-center gap-2 font-display text-2xl font-bold"><Sparkles className="h-6 w-6 text-primary" aria-hidden="true" /> {tr("J'apprends", "I learn")}</h2>
        <div className="flex items-center gap-2 text-sm font-medium">
          <span className="rounded-full border border-border bg-background px-3 py-1.5">{levelInfo ? (lang === "fr" ? levelInfo.name_fr : levelInfo.name_en) : data.level}</span>
          <span className="flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-amber-800 dark:bg-amber-950/30 dark:text-amber-200" aria-label={`${data.stars} ${tr("étoiles", "stars")}`}><Star className="h-4 w-4 fill-amber-400" aria-hidden="true" /> {data.stars}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Link to={first("reading")} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-primary px-3 py-4 text-center text-primary-foreground shadow-sm"><BookOpen className="h-8 w-8" aria-hidden="true" /><span className="font-display text-xl font-bold">{tr("Lecture", "Reading")}</span></Link>
        <Link to={first("math")} className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl bg-secondary px-3 py-4 text-center text-secondary-foreground shadow-sm"><Calculator className="h-8 w-8" aria-hidden="true" /><span className="font-display text-xl font-bold">{tr("Mathématiques", "Maths")}</span></Link>
      </div>
      {top.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">{top.map(({ view, reason }) => <ModuleCard key={view.module.slug} view={view} reason={reason} highlight />)}</div>
      ) : null}
      <div className="flex flex-wrap gap-2 text-sm">
        <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 font-medium">{tr("Tout le centre d'apprentissage", "The whole learning center")}</Link>
        <Link to="/dashboard/learn/library" className="inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 font-medium">{tr("Histoires", "Stories")}</Link>
        {askPrefs ? <Link to="/dashboard/learn/preferences" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-primary px-4 font-medium text-primary"><Settings2 className="h-4 w-4" aria-hidden="true" /> {tr("Personnaliser (facultatif)", "Personalise (optional)")}</Link> : null}
      </div>
    </section>
  );
}
