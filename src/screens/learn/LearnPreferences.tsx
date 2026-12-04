"use client";

import { useState } from "react";
import { Link } from "@/src/lib/next-router";
import { ArrowLeft, Check } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import { toast } from "@/src/components/ui/sonner";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { PREFERENCE_OPTIONS, useLearningCatalog, usePreferences, useSavePreferences, useStudentLevel, type LcPreferences } from "@/src/hooks/useLearning";

type Tr = (fr: string, en: string) => string;
const labels = (tr: Tr): Record<string, string> => ({
  reading: tr("Lecture", "Reading"), math: tr("Mathématiques", "Mathematics"), french: tr("Français", "French"), english: tr("Anglais", "English"), science: tr("Sciences", "Science"), general: tr("Culture générale", "General knowledge"),
  read_better: tr("Je veux mieux lire", "I want to read better"), understand_reading: tr("Je veux comprendre ce que je lis", "I want to understand what I read"), spelling: tr("Je veux améliorer mon orthographe", "I want to improve my spelling"), writing: tr("Je veux améliorer mon écriture", "I want to improve my writing"),
  memory: tr("Je veux améliorer ma mémoire", "I want to improve my memory"), focus: tr("Je veux mieux me concentrer", "I want to concentrate better"), own_pace: tr("Je veux apprendre à mon rythme", "I want to learn at my own pace"),
  exercises: tr("Exercices interactifs", "Interactive exercises"), games: tr("Jeux éducatifs", "Educational games"), stories: tr("Histoires illustrées", "Illustrated stories"), audio: tr("Écoute et lecture à voix haute", "Audio and read-aloud"), video: tr("Vidéos", "Videos"), mixed: tr("Un mélange de tout", "A mixture of everything"),
});

function Chips({ title, options, value, onChange, names }: { title: string; options: readonly string[]; value: string[]; onChange: (v: string[]) => void; names: Record<string, string> }) {
  return (
    <fieldset className="space-y-3">
      <legend className="font-display text-xl font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const on = value.includes(option);
          return (
            <button key={option} type="button" role="checkbox" aria-checked={on} onClick={() => onChange(on ? value.filter((v) => v !== option) : [...value, option])}
              className={cn("inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-base font-medium transition-colors", on ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card hover:border-primary/50")}>
              {on ? <Check className="h-4 w-4 text-primary" aria-hidden="true" /> : null}{names[option] ?? option}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Optional preferences with predefined choices. Skipping this page never blocks any exercise. */
export default function LearnPreferences() {
  const { tr, lang } = useLanguage();
  const catalog = useLearningCatalog();
  const prefs = usePreferences();
  const detected = useStudentLevel();
  if (prefs.isError || catalog.isError) return <ErrorPanel onRetry={() => { void prefs.refetch(); void catalog.refetch(); }} />;
  if (prefs.isLoading || !catalog.data) return <ListSkeleton rows={4} />;
  return <Form key={prefs.data?.updated_at ?? "new"} initial={prefs.data ?? null} levels={catalog.data.levels} detected={detected.data ?? "N1"} lang={lang} tr={tr} />;
}

function Form({ initial, levels, detected, lang, tr }: { initial: LcPreferences | null; levels: { code: string; name_fr: string; name_en: string; description_fr: string; description_en: string }[]; detected: string; lang: string; tr: Tr }) {
  const save = useSavePreferences();
  const names = labels(tr);
  const [subjects, setSubjects] = useState<string[]>(initial?.subjects ?? []);
  const [goals, setGoals] = useState<string[]>(initial?.goals ?? []);
  const [formats, setFormats] = useState<string[]>(initial?.formats ?? []);
  const [level, setLevel] = useState<string | null>(initial?.level_code ?? null);

  async function onSave() {
    try {
      await save.mutateAsync({ subjects, goals, formats, level_code: level, intro_dismissed: true });
      toast.success(tr("C'est enregistré !", "Saved!"));
    } catch {
      toast.error(tr("Impossible d'enregistrer pour le moment. Réessaie.", "Could not save right now. Try again."));
    }
  }

  return (
    <div className="space-y-8">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <header>
        <h1 className="font-display text-3xl font-bold">{tr("Mes préférences", "My preferences")}</h1>
        <p className="mt-1 text-lg text-muted-foreground">{tr("Choisis ce que tu veux. Tu peux changer quand tu veux, ou ne rien choisir : les exercices restent ouverts.", "Choose what you like. You can change it any time, or choose nothing: the exercises stay open.")}</p>
      </header>
      <Chips title={tr("Les matières que j'aime ou que je veux améliorer", "Subjects I like or want to improve")} options={PREFERENCE_OPTIONS.subjects} value={subjects} onChange={setSubjects} names={names} />
      <Chips title={tr("Mes objectifs", "My goals")} options={PREFERENCE_OPTIONS.goals.filter((g) => g !== "math")} value={goals} onChange={setGoals} names={names} />
      <fieldset className="space-y-3">
        <legend className="font-display text-xl font-semibold">{tr("Je veux améliorer mes maths", "I want to improve my maths")}</legend>
        <button type="button" role="checkbox" aria-checked={goals.includes("math")} onClick={() => setGoals((g) => (g.includes("math") ? g.filter((x) => x !== "math") : [...g, "math"]))}
          className={cn("inline-flex min-h-12 items-center gap-2 rounded-full border-2 px-4 text-base font-medium", goals.includes("math") ? "border-primary bg-primary/10" : "border-border bg-card")}>
          {goals.includes("math") ? <Check className="h-4 w-4 text-primary" aria-hidden="true" /> : null}{tr("Je veux améliorer mes maths", "I want to improve my maths")}
        </button>
      </fieldset>
      <Chips title={tr("Comment j'aime apprendre", "How I like to learn")} options={PREFERENCE_OPTIONS.formats} value={formats} onChange={setFormats} names={names} />
      <fieldset className="space-y-3">
        <legend className="font-display text-xl font-semibold">{tr("Mon niveau", "My level")}</legend>
        <p className="text-sm text-muted-foreground">{tr(`Sans choix de ta part, nous utilisons le niveau de ta classe quand l'école l'a indiqué (sinon le Niveau 1). Niveau actuel : ${detected}.`, `If you do not choose, we use your class level when the school has set it (otherwise Level 1). Current level: ${detected}.`)}</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={tr("Mon niveau", "My level")}>
          <button type="button" role="radio" aria-checked={level === null} onClick={() => setLevel(null)} className={cn("min-h-12 rounded-full border-2 px-4 font-medium", level === null ? "border-primary bg-primary/10" : "border-border bg-card")}>{tr("Automatique", "Automatic")}</button>
          {levels.map((l) => (
            <button key={l.code} type="button" role="radio" aria-checked={level === l.code} onClick={() => setLevel(l.code)} title={lang === "fr" ? l.description_fr : l.description_en} className={cn("min-h-12 rounded-full border-2 px-4 font-medium", level === l.code ? "border-primary bg-primary/10" : "border-border bg-card")}>{lang === "fr" ? l.name_fr : l.name_en}</button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button className="h-12 px-8 text-base" onClick={() => void onSave()} loading={save.isPending}>{tr("Enregistrer", "Save")}</Button>
        <Button asChild variant="outline" className="h-12 w-full px-8 text-base"><Link to="/dashboard/learn">{tr("Passer, aller aux exercices", "Skip, go to the exercises")}</Link></Button>
      </div>
    </div>
  );
}
