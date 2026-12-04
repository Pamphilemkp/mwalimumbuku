"use client";

import { useState } from "react";
import { Link } from "@/src/lib/next-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Eye, Plus } from "lucide-react";
import { supabase } from "@/src/integrations/supabase/client";
import { useAuth } from "@/src/hooks/useAuth";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Textarea } from "@/src/components/ui/textarea";
import { Label } from "@/src/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/src/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/src/components/ui/select";
import { toast } from "@/src/components/ui/sonner";
import { ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { cn } from "@/src/lib/utils";
import { moduleTitle, useLearningCatalog } from "@/src/hooks/useLearning";
import { errorMessage } from "@/src/lib/errors";

type Tr = (fr: string, en: string) => string;
const STATUSES = ["in_review", "draft", "approved", "published", "archived"] as const;
const statusLabel = (tr: Tr): Record<string, string> => ({ draft: tr("Brouillon", "Draft"), in_review: tr("À relire", "In review"), approved: tr("Approuvé", "Approved"), published: tr("Publié", "Published"), archived: tr("Archivé", "Archived") });
const originLabel = (tr: Tr): Record<string, string> => ({ reference: tr("Source fournie", "Supplied source"), computed: tr("Calculé et vérifié", "Computed and verified"), authored: tr("Rédigé (à relire)", "Written (to review)"), imported: tr("Importé", "Imported") });

/** Which moves the signed-in role may make from a status (the database enforces the same rules). */
function moves(status: string, admin: boolean): { to: string; label: (tr: Tr) => string }[] {
  const out: { to: string; label: (tr: Tr) => string }[] = [];
  if (status === "draft") out.push({ to: "in_review", label: (tr) => tr("Envoyer en relecture", "Send for review") });
  if (status === "in_review") out.push({ to: "approved", label: (tr) => tr("Approuver", "Approve") }, { to: "draft", label: (tr) => tr("Renvoyer en brouillon", "Back to draft") });
  if (admin && status === "approved") out.push({ to: "published", label: (tr) => tr("Publier", "Publish") }, { to: "in_review", label: (tr) => tr("Remettre en relecture", "Back to review") });
  if (admin && status === "published") out.push({ to: "in_review", label: (tr) => tr("Retirer pour relecture", "Pull back for review") });
  if (admin && status !== "archived") out.push({ to: "archived", label: (tr) => tr("Archiver", "Archive") });
  if (admin && status === "archived") out.push({ to: "draft", label: (tr) => tr("Restaurer en brouillon", "Restore as draft") });
  return out;
}

export default function LearnManage() {
  const { tr, lang } = useLanguage();
  const { role } = useAuth();
  const admin = role === "admin";
  const qc = useQueryClient();
  const catalog = useLearningCatalog();
  const [module, setModule] = useState<string>("reading-twin-letters");
  const [status, setStatus] = useState<string>("in_review");
  const [tab, setTab] = useState<"exercises" | "stories" | "levels">("exercises");
  const [dialog, setDialog] = useState<"exercise" | "story" | null>(null);
  const [key, setKey] = useState<{ id: string; value: string; explanation: string } | null>(null);

  const activities = useQuery({
    queryKey: ["lc-manage-activities", module],
    queryFn: async () => {
      const { data, error } = await supabase.from("lc_activities").select("id, kind, level_code, difficulty, topic, prompt, status, origin, instructions").eq("module_slug", module).order("level_code").order("difficulty").limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  const stories = useQuery({
    queryKey: ["lc-manage-stories"],
    queryFn: async () => {
      const { data, error } = await supabase.from("lc_stories").select("slug, title_fr, reading_level, status, origin").order("reading_level").order("title_fr");
      if (error) throw error;
      return data ?? [];
    },
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["lc-manage-activities"] });
    void qc.invalidateQueries({ queryKey: ["lc-manage-stories"] });
    void qc.invalidateQueries({ queryKey: ["lc-catalog"] });
    void qc.invalidateQueries({ queryKey: ["lc-activities"] });
    void qc.invalidateQueries({ queryKey: ["lc-stories"] });
  };
  const move = useMutation({
    mutationFn: async ({ kind, ref, to }: { kind: "activity" | "story"; ref: string; to: string }) => {
      const { error } = await supabase.rpc("lc_set_status", { _kind: kind, _ref: ref, _to: to, _note: "" });
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const publishAll = useMutation({
    mutationFn: async (kind: "module" | "stories") => {
      const { data, error } = kind === "module" ? await supabase.rpc("lc_publish_reviewed", { _module: module, _note: "" }) : await supabase.rpc("lc_publish_stories", { _note: "" });
      if (error) throw error;
      return data as number;
    },
    onSuccess: (n) => { toast.success(tr(`${n} élément(s) publié(s).`, `${n} item(s) published.`)); refresh(); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (catalog.isError) return <ErrorPanel onRetry={() => void catalog.refetch()} />;
  if (!catalog.data) return <ListSkeleton rows={4} />;
  const names = statusLabel(tr);
  const origins = originLabel(tr);
  const items = (activities.data ?? []).filter((a) => a.status === status);
  const countOf = (s: string) => (activities.data ?? []).filter((a) => a.status === s).length;

  async function showKey(id: string) {
    const { data, error } = await supabase.rpc("lc_get_key", { _activity_id: id });
    if (error) { toast.error(errorMessage(error)); return; }
    const info = (data ?? {}) as { answer?: unknown; explanation?: string };
    setKey({ id, value: Array.isArray(info.answer) ? (info.answer as string[]).join(" ") : String(info.answer ?? ""), explanation: info.explanation ?? "" });
  }

  return (
    <div className="space-y-6">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">{tr("Gérer les contenus", "Manage content")}</h1>
          <p className="mt-1 max-w-2xl text-muted-foreground">{tr("Relire, approuver et publier. Seul un administrateur publie : les élèves ne voient que les contenus publiés.", "Review, approve and publish. Only an administrator publishes: students only see published content.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="gap-2" onClick={() => setDialog("exercise")}><Plus className="h-4 w-4" /> {tr("Nouvel exercice", "New exercise")}</Button>
          <Button variant="outline" className="gap-2" onClick={() => setDialog("story")}><Plus className="h-4 w-4" /> {tr("Nouvelle histoire", "New story")}</Button>
        </div>
      </header>

      <div className="flex flex-wrap gap-2" role="tablist">
        {(["exercises", "stories", ...(admin ? ["levels"] : [])] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t as typeof tab)} className={cn("min-h-11 rounded-full border-2 px-4 font-medium", tab === t ? "border-primary bg-primary/10" : "border-border")}>
            {t === "exercises" ? tr("Exercices", "Exercises") : t === "stories" ? tr("Histoires", "Stories") : tr("Niveaux", "Levels")}
          </button>
        ))}
      </div>

      {tab === "exercises" ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Select value={module} onValueChange={setModule}>
              <SelectTrigger className="h-11 w-full sm:w-80" aria-label={tr("Module", "Module")}><SelectValue /></SelectTrigger>
              <SelectContent>{catalog.data.modules.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.icon} {moduleTitle(m, lang)}</SelectItem>)}</SelectContent>
            </Select>
            {admin ? <Button variant="outline" onClick={() => publishAll.mutate("module")} loading={publishAll.isPending}>{tr("Publier tout ce qui est relu", "Publish everything reviewed")}</Button> : null}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Filtrer par statut", "Filter by status")}>
            {STATUSES.map((s) => <button key={s} onClick={() => setStatus(s)} aria-pressed={status === s} className={cn("min-h-11 rounded-full border-2 px-3 text-sm font-medium", status === s ? "border-primary bg-primary/10" : "border-border")}>{names[s]} ({countOf(s)})</button>)}
          </div>
          {activities.isLoading ? <ListSkeleton rows={3} /> : items.length === 0 ? <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">{tr("Rien dans ce statut.", "Nothing with this status.")}</p> : (
            <ul className="space-y-2">
              {items.slice(0, 100).map((a) => (
                <li key={a.id} className="rounded-xl border border-border bg-card p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{a.prompt}</p>
                      <p className="text-xs text-muted-foreground">{a.level_code} · {tr("difficulté", "difficulty")} {a.difficulty} · {a.kind} · {a.topic} · {origins[a.origin] ?? a.origin}</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="ghost" className="gap-1" onClick={() => void showKey(a.id)}><Eye className="h-3.5 w-3.5" /> {tr("Réponse", "Answer")}</Button>
                      {moves(a.status, admin).map((m) => <Button key={m.to} size="sm" variant={m.to === "published" || m.to === "approved" ? "default" : "outline"} disabled={move.isPending} onClick={() => move.mutate({ kind: "activity", ref: a.id, to: m.to })}>{m.label(tr)}</Button>)}
                    </div>
                  </div>
                  {key?.id === a.id ? <p className="mt-2 rounded bg-muted px-2 py-1 text-sm">{tr("Bonne réponse :", "Correct answer:")} <strong>{key.value}</strong>{key.explanation ? <span className="block text-muted-foreground">{key.explanation}</span> : null}</p> : null}
                </li>
              ))}
              {items.length > 100 ? <li className="text-center text-sm text-muted-foreground">{tr(`${items.length - 100} autres éléments : filtrez par module pour les voir.`, `${items.length - 100} more items: filter by module to see them.`)}</li> : null}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "stories" ? (
        <section className="space-y-3">
          {admin ? <Button variant="outline" onClick={() => publishAll.mutate("stories")} loading={publishAll.isPending}>{tr("Publier toutes les histoires relues", "Publish all reviewed stories")}</Button> : null}
          <ul className="space-y-2">
            {(stories.data ?? []).map((s) => (
              <li key={s.slug} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3">
                <div><p className="font-medium">{s.title_fr}</p><p className="text-xs text-muted-foreground">{tr("Niveau de lecture", "Reading level")} {s.reading_level} · {names[s.status]} · {origins[s.origin] ?? s.origin}</p></div>
                <div className="flex flex-wrap gap-1.5">{moves(s.status, admin).map((m) => <Button key={m.to} size="sm" variant={m.to === "published" || m.to === "approved" ? "default" : "outline"} disabled={move.isPending} onClick={() => move.mutate({ kind: "story", ref: s.slug, to: m.to })}>{m.label(tr)}</Button>)}</div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === "levels" && admin ? <LevelsEditor levels={catalog.data.levels} onSaved={refresh} /> : null}

      <ExerciseDialog open={dialog === "exercise"} onClose={() => setDialog(null)} modules={catalog.data.modules.map((m) => ({ slug: m.slug, title: moduleTitle(m, lang) }))} levels={catalog.data.levels.map((l) => l.code)} onCreated={() => { refresh(); setDialog(null); }} />
      <StoryDialog open={dialog === "story"} onClose={() => setDialog(null)} levels={catalog.data.levels.map((l) => l.code)} onCreated={() => { refresh(); setDialog(null); }} />
    </div>
  );
}

function LevelsEditor({ levels, onSaved }: { levels: { code: string; name_fr: string; grade_sort_min: number | null; grade_sort_max: number | null }[]; onSaved: () => void }) {
  const { tr } = useLanguage();
  const [draft, setDraft] = useState(() => Object.fromEntries(levels.map((l) => [l.code, [l.grade_sort_min ?? "", l.grade_sort_max ?? ""] as [number | string, number | string]])));
  async function save() {
    for (const l of levels) {
      const [min, max] = draft[l.code];
      const { error } = await supabase.from("lc_levels").update({ grade_sort_min: min === "" ? null : Number(min), grade_sort_max: max === "" ? null : Number(max) }).eq("code", l.code);
      if (error) { toast.error(errorMessage(error)); return; }
    }
    toast.success(tr("Correspondance enregistrée.", "Mapping saved."));
    onSaved();
  }
  return (
    <section className="space-y-3">
      <p className="max-w-2xl text-sm text-muted-foreground">{tr("Chaque niveau d'apprentissage correspond à un rang de classe de l'école (l'ordre des niveaux scolaires). Ce n'est pas un programme officiel : modifiez-le selon vos écoles.", "Each learning level matches a rank of the school's grade levels (their sort order). This is not an official curriculum: change it to suit your schools.")}</p>
      {levels.map((l) => (
        <div key={l.code} className="flex flex-wrap items-center gap-2">
          <span className="w-28 font-medium">{l.code} · {l.name_fr}</span>
          <Input aria-label={`${l.code} min`} className="w-20" inputMode="numeric" value={draft[l.code][0]} onChange={(e) => setDraft({ ...draft, [l.code]: [e.target.value, draft[l.code][1]] })} />
          <span>–</span>
          <Input aria-label={`${l.code} max`} className="w-20" inputMode="numeric" value={draft[l.code][1]} onChange={(e) => setDraft({ ...draft, [l.code]: [draft[l.code][0], e.target.value] })} />
        </div>
      ))}
      <Button onClick={() => void save()}>{tr("Enregistrer", "Save")}</Button>
    </section>
  );
}

function ExerciseDialog({ open, onClose, modules, levels, onCreated }: { open: boolean; onClose: () => void; modules: { slug: string; title: string }[]; levels: string[]; onCreated: () => void }) {
  const { tr } = useLanguage();
  const [f, setF] = useState({ module: "reading-sounds", level: "N2", difficulty: "1", topic: "", instructions: "", prompt: "", media: "", explanation: "" });
  const [options, setOptions] = useState(["", "", "", ""]);
  const [correct, setCorrect] = useState(0);
  const [busy, setBusy] = useState(false);
  const filled = options.map((o) => o.trim()).filter(Boolean);
  const valid = f.prompt.trim() && f.instructions.trim().length >= 3 && filled.length >= 2 && options[correct]?.trim();
  async function create() {
    setBusy(true);
    const { error } = await supabase.rpc("lc_create_activity", { _module: f.module, _kind: "choice", _level: f.level, _difficulty: Number(f.difficulty), _topic: f.topic, _objective: f.topic, _instructions: f.instructions, _prompt: f.prompt, _media: f.media, _payload: { options: filled } as never, _answer: options[correct].trim() as never, _explanation: f.explanation });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success(tr("Exercice créé en brouillon.", "Exercise created as a draft."));
    onCreated();
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{tr("Nouvel exercice à choix", "New multiple-choice exercise")}</DialogTitle><DialogDescription>{tr("Il est créé en brouillon. Il faudra l'envoyer en relecture, l'approuver, puis un administrateur le publiera.", "It is created as a draft. It must be sent for review and approved, then an administrator publishes it.")}</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div><Label>{tr("Module", "Module")}</Label><Select value={f.module} onValueChange={(v) => setF({ ...f, module: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{modules.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.title}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>{tr("Niveau", "Level")}</Label><Select value={f.level} onValueChange={(v) => setF({ ...f, level: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{levels.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>{tr("Difficulté (1-3)", "Difficulty (1-3)")}</Label><Select value={f.difficulty} onValueChange={(v) => setF({ ...f, difficulty: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["1", "2", "3"].map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent></Select></div>
            <div><Label htmlFor="ex-topic">{tr("Thème", "Topic")}</Label><Input id="ex-topic" value={f.topic} onChange={set("topic")} maxLength={80} /></div>
          </div>
          <div><Label htmlFor="ex-instr">{tr("Consigne", "Instructions")}</Label><Input id="ex-instr" value={f.instructions} onChange={set("instructions")} maxLength={300} /></div>
          <div><Label htmlFor="ex-prompt">{tr("Question", "Question")}</Label><Textarea id="ex-prompt" value={f.prompt} onChange={set("prompt")} maxLength={600} rows={2} /></div>
          <div><Label htmlFor="ex-media">{tr("Image (un emoji)", "Picture (an emoji)")}</Label><Input id="ex-media" value={f.media} onChange={set("media")} maxLength={40} /></div>
          <fieldset className="space-y-2"><legend className="text-sm font-medium">{tr("Réponses possibles (cochez la bonne)", "Possible answers (tick the right one)")}</legend>
            {options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="correct" checked={correct === i} onChange={() => setCorrect(i)} aria-label={tr(`Bonne réponse : choix ${i + 1}`, `Correct: choice ${i + 1}`)} className="h-5 w-5" />
                <Input value={o} onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} aria-label={tr(`Choix ${i + 1}`, `Choice ${i + 1}`)} maxLength={80} />
              </div>
            ))}
          </fieldset>
          <div><Label htmlFor="ex-expl">{tr("Explication (affichée à l'élève)", "Explanation (shown to the student)")}</Label><Textarea id="ex-expl" value={f.explanation} onChange={set("explanation")} maxLength={400} rows={2} /></div>
          <Button className="h-11 w-full" disabled={!valid} loading={busy} onClick={() => void create()}>{tr("Créer le brouillon", "Create the draft")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function StoryDialog({ open, onClose, levels, onCreated }: { open: boolean; onClose: () => void; levels: string[]; onCreated: () => void }) {
  const { tr } = useLanguage();
  const [f, setF] = useState({ title: "", summary: "", cover: "📖", readingLevel: "1", level: "N1", pages: "" });
  const [busy, setBusy] = useState(false);
  const pages = f.pages.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const slug = f.title.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
  async function create() {
    setBusy(true);
    const { error } = await supabase.rpc("lc_create_story", { _slug: slug, _title: f.title.trim(), _summary: f.summary, _cover: f.cover, _reading_level: Number(f.readingLevel), _level: f.level, _pages: pages.map((body) => ({ body, illustration: "" })) as never });
    setBusy(false);
    if (error) { toast.error(errorMessage(error)); return; }
    toast.success(tr("Histoire créée en brouillon.", "Story created as a draft."));
    onCreated();
  }
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader><DialogTitle>{tr("Nouvelle histoire", "New story")}</DialogTitle><DialogDescription>{tr("Séparez les pages par une ligne vide. Elle est créée en brouillon.", "Separate pages with a blank line. It is created as a draft.")}</DialogDescription></DialogHeader>
        <div className="space-y-3">
          <div><Label htmlFor="st-title">{tr("Titre", "Title")}</Label><Input id="st-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={120} /></div>
          <div><Label htmlFor="st-sum">{tr("Résumé", "Summary")}</Label><Input id="st-sum" value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} maxLength={300} /></div>
          <div className="grid grid-cols-3 gap-2">
            <div><Label htmlFor="st-cover">{tr("Couverture", "Cover")}</Label><Input id="st-cover" value={f.cover} onChange={(e) => setF({ ...f, cover: e.target.value })} maxLength={40} /></div>
            <div><Label>{tr("Niveau de lecture", "Reading level")}</Label><Select value={f.readingLevel} onValueChange={(v) => setF({ ...f, readingLevel: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["1", "2"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>{tr("Niveau", "Level")}</Label><Select value={f.level} onValueChange={(v) => setF({ ...f, level: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{levels.map((l) => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent></Select></div>
          </div>
          <div><Label htmlFor="st-pages">{tr("Pages", "Pages")} ({pages.length})</Label><Textarea id="st-pages" rows={8} value={f.pages} onChange={(e) => setF({ ...f, pages: e.target.value })} /></div>
          <Button className="h-11 w-full" disabled={!f.title.trim() || slug.length < 3 || pages.length === 0} loading={busy} onClick={() => void create()}>{tr("Créer le brouillon", "Create the draft")}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
