"use client";

import { Link } from "@/src/lib/next-router";
import { ArrowLeft } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/src/integrations/supabase/client";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { moduleObjective, moduleTitle, useLearningCatalog } from "@/src/hooks/useLearning";

/** The educational library as it really is in the database: only published content is counted. */
export default function LearnCatalogue() {
  const { tr, lang } = useLanguage();
  const catalog = useLearningCatalog();
  const stories = useQuery({
    queryKey: ["lc-story-counts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("lc_stories").select("reading_level").eq("status", "published");
      if (error) throw error;
      return data ?? [];
    },
  });
  if (catalog.isError) return <ErrorPanel onRetry={() => void catalog.refetch()} />;
  if (!catalog.data) return <ListSkeleton rows={4} />;
  const { modules, counts, levels, subjects } = catalog.data;
  const kindName: Record<string, string> = { choice: tr("Choix", "Choice"), order: tr("Ordre", "Ordering"), number: tr("Nombre", "Number") };
  const storyCounts = new Map<number, number>();
  for (const s of stories.data ?? []) storyCounts.set(s.reading_level, (storyCounts.get(s.reading_level) ?? 0) + 1);
  return (
    <div className="space-y-6">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <header>
        <h1 className="font-display text-3xl font-bold">{tr("Catalogue de la bibliothèque éducative", "Educational library catalogue")}</h1>
        <p className="mt-1 text-muted-foreground">{tr("Ce qui est publié aujourd'hui. Les contenus en relecture ne sont pas comptés.", "What is published today. Content under review is not counted.")}</p>
      </header>
      {subjects.filter((s) => s.has_content).map((subject) => (
        <section key={subject.code} className="space-y-2">
          <h2 className="font-display text-xl font-semibold">{subject.icon} {lang === "fr" ? subject.name_fr : subject.name_en}</h2>
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="bg-muted/50"><tr><th className="p-3">{tr("Module", "Module")}</th>{levels.map((l) => <th key={l.code} className="p-3 text-center">{l.code}</th>)}<th className="p-3">{tr("Types", "Types")}</th></tr></thead>
              <tbody>
                {modules.filter((m) => m.subject_code === subject.code).map((m) => {
                  const rows = counts.filter((c) => c.module_slug === m.slug);
                  const kinds = [...new Set(rows.map((r) => r.kind ?? ""))].filter(Boolean);
                  return (
                    <tr key={m.slug} className="border-t border-border align-top">
                      <td className="p-3"><p className="font-medium">{m.icon} {moduleTitle(m, lang)}</p><p className="text-xs text-muted-foreground">{moduleObjective(m, lang)}</p></td>
                      {levels.map((l) => <td key={l.code} className="p-3 text-center">{rows.filter((r) => r.level_code === l.code).reduce((n, r) => n + (r.activities ?? 0), 0) || "–"}</td>)}
                      <td className="p-3">{kinds.map((k) => kindName[k] ?? k).join(", ") || "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className="space-y-2">
        <h2 className="font-display text-xl font-semibold">📖 {tr("Histoires", "Stories")}</h2>
        <ul className="list-disc pl-5">{[...storyCounts.entries()].sort().map(([level, n]) => <li key={level}>{tr(`Niveau de lecture ${level} : ${n} histoire(s)`, `Reading level ${level}: ${n} story(ies)`)}</li>)}{storyCounts.size === 0 ? <li>{tr("Aucune histoire publiée pour le moment.", "No story published yet.")}</li> : null}</ul>
      </section>
    </div>
  );
}
