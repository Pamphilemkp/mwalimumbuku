// In-memory stand-in for the learning center's tables and functions, used by the fake Supabase in the
// browser tests. It serves the REAL content (lib/learning/content) and re-implements the grading and
// review rules of the SQL functions, so the screens are exercised against the actual exercises.
// The SQL itself is tested separately on PGlite (supabase/tests/learning-center.test.mts).
import { allActivities, allStories, MODULES } from "../../lib/learning/content/index.ts";

const uid = "11111111-1111-4111-8111-111111111111";
const idOf = (key) => `lc-${key}`;
const LEVELS = ["N1", "N2", "N3", "N4", "N5", "N6"].map((code, i) => ({ code, name_fr: `Niveau ${i + 1}`, name_en: `Level ${i + 1}`, description_fr: "", description_en: "", sort_order: i + 1, grade_sort_min: i + 1, grade_sort_max: i + 1 }));
const SUBJECTS = [
  { code: "reading", name_fr: "Lecture", name_en: "Reading", icon: "📖", sort_order: 1, has_content: true },
  { code: "math", name_fr: "Mathématiques", name_en: "Mathematics", icon: "🔢", sort_order: 2, has_content: true },
  { code: "french", name_fr: "Français", name_en: "French", icon: "✍️", sort_order: 3, has_content: false },
];

export function createLearningState(role) {
  const activities = allActivities().map((a) => ({ ...a, id: idOf(a.key), external_key: a.key, module_slug: a.module, level_code: a.level, est_seconds: a.seconds, language: "fr", author_id: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(), reviewed_by: null, reviewed_at: null }));
  const stories = allStories().map((s) => ({ slug: s.slug, title_fr: s.title, summary_fr: s.summary, cover: s.cover, reading_level: s.readingLevel, level_code: s.level, language: "fr", status: s.status, origin: s.origin, author_id: null, reviewed_by: null, reviewed_at: null, created_at: "", updated_at: "" }));
  const pages = allStories().flatMap((s) => s.pages.map((p, i) => ({ story_slug: s.slug, page_no: i + 1, body: p.body, illustration: p.illustration })));
  const modules = MODULES.map((m) => ({ slug: m.slug, subject_code: m.subject, title_fr: m.titleFr, title_en: m.titleEn, objective_fr: m.objectiveFr, objective_en: m.objectiveEn, skill: m.skill, icon: m.icon, level_min: m.levelMin, level_max: m.levelMax, sort_order: m.sort, created_at: "", updated_at: "" }));
  return { role, activities, stories, pages, modules, progress: new Map(), storyProgress: new Map(), prefs: null, attempts: [], notifications: [], log: [] };
}

const isEducator = (st) => st.role === "admin" || st.role === "teacher";
const visible = (st, a) => a.status === "published" || (isEducator(st) && a.status !== "archived");
// Like the database: students never receive the answer key or the explanation in the list.
const publicRow = (a) => { const { key, answer, seconds, explanation, ...rest } = a; return rest; };

function matches(row, params) {
  for (const [k, v] of params) {
    if (["select", "order", "limit", "offset"].includes(k)) continue;
    const m = v.match(/^(eq|in|neq)\.(.*)$/);
    if (!m) continue;
    const cell = String(row[k]);
    if (m[1] === "eq" && cell !== m[2]) return false;
    if (m[1] === "neq" && cell === m[2]) return false;
    if (m[1] === "in" && !m[2].replace(/^\(|\)$/g, "").split(",").includes(cell)) return false;
  }
  return true;
}

export function handleRest(st, table, params, method, body, object) {
  const level = st.prefs?.level_code ?? process.env.FAKE_LEVEL ?? "N2";
  void level;
  const rows = (list) => ({ rows: list.filter((r) => matches(r, params)) });
  switch (table) {
    case "lc_subjects": return rows(SUBJECTS);
    case "lc_levels": return method === "PATCH" ? { rows: [] } : rows(LEVELS);
    case "lc_modules": return rows(st.modules);
    case "lc_module_counts": {
      const map = new Map();
      for (const a of st.activities.filter((x) => x.status === "published")) {
        const k = `${a.module_slug}|${a.level_code}|${a.kind}`;
        map.set(k, (map.get(k) ?? 0) + 1);
      }
      return { rows: [...map.entries()].map(([k, n]) => { const [module_slug, level_code, kind] = k.split("|"); return { module_slug, level_code, kind, activities: n }; }) };
    }
    case "lc_activities": return rows(st.activities.filter((a) => visible(st, a)).map(publicRow));
    case "lc_stories": return rows(st.stories.filter((s) => s.status === "published" || isEducator(st)));
    case "lc_story_pages": return rows(st.pages);
    case "lc_progress": return rows([...st.progress.entries()].map(([activity_id, p]) => ({ user_id: uid, activity_id, ...p })));
    case "lc_preferences":
      if (method === "POST") { st.prefs = { user_id: uid, ...(st.prefs ?? {}), ...body, updated_at: new Date().toISOString() }; return { rows: [], status: 201 }; }
      return { rows: st.prefs ? [st.prefs] : [] };
    case "lc_attempts": return { rows: st.attempts };
    default: return null;
  }
}

function stars(prior, already) { return already > 0 ? 0 : prior === 0 ? 3 : prior === 1 ? 2 : 1; }

export function handleRpc(st, name, args) {
  switch (name) {
    case "lc_student_level": return st.prefs?.level_code ?? process.env.FAKE_LEVEL ?? "N2";
    case "lc_progress_for": {
      const byModule = new Map();
      for (const [activityId, p] of st.progress) {
        const a = st.activities.find((x) => x.id === activityId);
        if (!a) continue;
        const m = byModule.get(a.module_slug) ?? { module_slug: a.module_slug, attempted: 0, correct: 0, stars: 0, mastered: 0, last_at: null };
        m.attempted += 1; m.correct += p.correct_attempts; m.stars += p.best_stars; if (p.best_stars > 0) m.mastered += 1; m.last_at = p.last_attempt_at;
        byModule.set(a.module_slug, m);
      }
      return [...byModule.values()];
    }
    case "lc_stories_progress_for": return [...st.storyProgress.entries()].map(([story_slug, p]) => ({ story_slug, ...p }));
    case "lc_submit_answer": {
      const a = st.activities.find((x) => x.id === args._activity_id && x.status === "published");
      if (!a) return { error: { code: "P0001", message: "activity not available" } };
      const answer = args._answer;
      const key = a.answer;
      let correct;
      if (a.kind === "choice") correct = typeof answer === "string" && answer === key;
      else if (a.kind === "order") correct = Array.isArray(answer) && JSON.stringify(answer) === JSON.stringify(key);
      else correct = Number(String(answer).trim()) === Number(key);
      const prev = st.progress.get(a.id) ?? { attempts: 0, correct_attempts: 0, best_stars: 0, last_attempt_at: null };
      const earned = correct ? stars(prev.attempts, prev.best_stars) : 0;
      const wrongBefore = st.attempts.filter((t) => t.activity_id === a.id && !t.is_correct).length;
      st.attempts.push({ activity_id: a.id, is_correct: correct });
      st.progress.set(a.id, { attempts: prev.attempts + 1, correct_attempts: prev.correct_attempts + (correct ? 1 : 0), best_stars: Math.max(prev.best_stars, earned), last_attempt_at: new Date().toISOString() });
      return { correct, stars: earned, attemptNo: prev.attempts + 1, explanation: a.explanation, answer: correct || wrongBefore + 1 >= 2 ? key : null };
    }
    case "lc_save_story_progress": {
      const story = st.stories.find((s) => s.slug === args._story && s.status === "published");
      const last = Math.max(0, ...st.pages.filter((p) => p.story_slug === args._story).map((p) => p.page_no));
      if (!story) return { error: { code: "P0001", message: "story not available" } };
      if (args._page < 1 || args._page > last) return { error: { code: "P0001", message: "page out of range" } };
      const prev = st.storyProgress.get(args._story);
      st.storyProgress.set(args._story, { last_page: Math.max(prev?.last_page ?? 1, args._page), completed_at: prev?.completed_at ?? (args._page === last ? new Date().toISOString() : null) });
      return { lastPage: args._page, completed: args._page === last };
    }
    case "lc_set_status": {
      const list = args._kind === "activity" ? st.activities : st.stories;
      const item = list.find((x) => (args._kind === "activity" ? x.id : x.slug) === args._ref);
      if (!item) return { error: { code: "P0001", message: "item not found" } };
      const admin = st.role === "admin";
      const ok = isEducator(st) && ((item.status === "draft" && args._to === "in_review") || (item.status === "in_review" && ["approved", "draft"].includes(args._to)) || (admin && ((item.status === "approved" && ["published", "in_review"].includes(args._to)) || (item.status === "published" && args._to === "in_review") || args._to === "archived" || (item.status === "archived" && args._to === "draft"))));
      if (!ok) return { error: { code: "P0001", message: "this change of status is not allowed for your role" } };
      item.status = args._to;
      return args._to;
    }
    case "lc_publish_reviewed": {
      if (st.role !== "admin") return { error: { code: "P0001", message: "only an administrator can publish" } };
      const items = st.activities.filter((a) => a.module_slug === args._module && ["in_review", "approved"].includes(a.status));
      for (const a of items) a.status = "published";
      return items.length;
    }
    case "lc_publish_stories": {
      if (st.role !== "admin") return { error: { code: "P0001", message: "only an administrator can publish" } };
      const items = st.stories.filter((s) => ["in_review", "approved"].includes(s.status));
      for (const s of items) s.status = "published";
      return items.length;
    }
    case "lc_get_key": { const a = st.activities.find((x) => x.id === args._activity_id); return isEducator(st) && a ? { answer: a.answer, explanation: a.explanation } : null; }
    case "lc_recommend_module": st.notifications.push({ student: args._student, module: args._module }); return "n1";
    case "lc_create_activity": return "new-activity";
    default: return undefined;
  }
}
