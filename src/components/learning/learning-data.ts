import { useMemo } from 'react';
import { recommend, type Recommendation } from '@/lib/learning/recommend';
import { allowedLevels } from '@/lib/learning/levels';
import { useLearningCatalog, useModuleProgress, usePreferences, useStudentLevel, type LcModule, type ModuleProgressRow } from '@/src/hooks/useLearning';

export type ModuleView = {
  module: LcModule;
  /** Published activities at the student's level (and the one below). */
  usable: number;
  /** Published activities at any level. */
  total: number;
  progress: ModuleProgressRow | undefined;
  /** Share of the usable activities already solved, 0 to 1. */
  coverage: number;
};

/** Everything the learning screens need about the signed-in student, with the recommendations worked out. */
export function useLearningData() {
  const catalog = useLearningCatalog();
  const level = useStudentLevel();
  const prefs = usePreferences();
  const progress = useModuleProgress();

  const data = useMemo(() => {
    if (!catalog.data) return null;
    const lv = level.data ?? 'N1';
    const allowed = new Set(allowedLevels(lv));
    const byModule = new Map((progress.data ?? []).map((p) => [p.module_slug, p]));
    const views: ModuleView[] = catalog.data.modules.map((module) => {
      const rows = catalog.data.counts.filter((c) => c.module_slug === module.slug);
      const total = rows.reduce((n, r) => n + (r.activities ?? 0), 0);
      const usable = rows.filter((r) => r.level_code && allowed.has(r.level_code)).reduce((n, r) => n + (r.activities ?? 0), 0);
      const p = byModule.get(module.slug);
      return { module, total, usable, progress: p, coverage: usable === 0 ? 0 : Math.min(1, (p?.mastered ?? 0) / usable) };
    });
    const preferences = { subjects: prefs.data?.subjects ?? [], goals: prefs.data?.goals ?? [], formats: prefs.data?.formats ?? [] };
    const recommendations: Recommendation[] = recommend({
      level: lv,
      prefs: preferences,
      modules: catalog.data.modules.map((m) => ({ slug: m.slug, subject_code: m.subject_code, sort_order: m.sort_order })),
      counts: catalog.data.counts,
      progress: (progress.data ?? []).map((p) => ({ module_slug: p.module_slug, attempted: p.attempted, correct: p.correct, mastered: p.mastered, last_at: p.last_at })),
    });
    const stars = (progress.data ?? []).reduce((n, p) => n + p.stars, 0);
    return { level: lv, views, recommendations, stars, preferences, levels: catalog.data.levels, subjects: catalog.data.subjects };
  }, [catalog.data, level.data, prefs.data, progress.data]);

  return { data, catalog, level, prefs, progress };
}
