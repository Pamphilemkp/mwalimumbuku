"use client";

import { useState } from "react";
import { Link } from "@/src/lib/next-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Send, Star } from "lucide-react";
import { supabase } from "@/src/integrations/supabase/client";
import { useAuth } from "@/src/hooks/useAuth";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/src/components/ui/select";
import { toast } from "@/src/components/ui/sonner";
import { EmptyState, ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { moduleTitle, useLearningCatalog, useModuleProgress, useStories, useStoryProgress } from "@/src/hooks/useLearning";
import { errorMessage } from "@/src/lib/errors";

type Person = { user_id: string; full_name: string };

/** Which students may this adult see? Teachers: their course students. Parents: their children. Administrators: everyone (searchable). */
function useStudents(role: string | null, userId: string | undefined, search: string) {
  return useQuery({
    queryKey: ["lc-students", role, userId, search],
    enabled: !!userId && !!role,
    queryFn: async (): Promise<Person[]> => {
      let ids: string[] = [];
      if (role === "teacher") {
        const { data, error } = await supabase.from("course_enrollments").select("user_id, courses!inner(teacher_id)").eq("courses.teacher_id", userId!);
        if (error) throw error;
        ids = [...new Set((data ?? []).map((r) => r.user_id))];
      } else if (role === "parent") {
        const { data, error } = await supabase.from("parent_student").select("student_id").eq("parent_id", userId!);
        if (error) throw error;
        ids = (data ?? []).map((r) => r.student_id);
      } else {
        const { data, error } = await supabase.from("profile_labels").select("user_id, full_name").ilike("full_name", `%${search}%`).limit(60);
        if (error) throw error;
        return (data ?? []).filter((p): p is Person => !!p.user_id && !!p.full_name);
      }
      if (ids.length === 0) return [];
      const { data, error } = await supabase.from("profile_labels").select("user_id, full_name").in("user_id", ids.slice(0, 200));
      if (error) throw error;
      return (data ?? []).filter((p): p is Person => !!p.user_id && !!p.full_name).sort((a, b) => a.full_name.localeCompare(b.full_name));
    },
  });
}

export default function LearnProgress() {
  const { tr, lang } = useLanguage();
  const { user, role } = useAuth();
  const [search, setSearch] = useState("");
  const [student, setStudent] = useState<string | null>(null);
  const people = useStudents(role, user?.id, search);
  const catalog = useLearningCatalog();
  const progress = useModuleProgress(student ?? undefined);
  const storyProgress = useStoryProgress(student ?? undefined);
  const stories = useStories();
  const [rec, setRec] = useState<string>("");

  if (people.isError || catalog.isError) return <ErrorPanel onRetry={() => { void people.refetch(); void catalog.refetch(); }} />;
  const modules = catalog.data?.modules ?? [];
  const rows = (progress.data ?? []).map((p) => ({ p, m: modules.find((x) => x.slug === p.module_slug) })).filter((r) => r.m);
  const stars = rows.reduce((n, r) => n + r.p.stars, 0);
  const needsPractice = rows.filter((r) => r.p.attempted >= 5 && r.p.mastered / r.p.attempted < 0.5);
  const storiesRead = (storyProgress.data ?? []).filter((s) => s.completed_at).length;
  const canRecommend = role === "teacher" || role === "admin";

  async function recommend() {
    if (!student || !rec) return;
    const { error } = await supabase.rpc("lc_recommend_module", { _student: student, _module: rec, _message: "" });
    if (error) toast.error(errorMessage(error));
    else toast.success(tr("Recommandation envoyée à l'élève.", "Recommendation sent to the student."));
  }

  return (
    <div className="space-y-6">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <header>
        <h1 className="font-display text-3xl font-bold">{tr("Progression d'apprentissage", "Learning progress")}</h1>
        <p className="mt-1 text-muted-foreground">{role === "parent" ? tr("Les activités de lecture et de calcul de votre enfant.", "Your child's reading and maths activities.") : tr("Les activités de lecture et de calcul de vos élèves. Seuls les élèves que vous avez le droit de suivre apparaissent.", "Your students' reading and maths activities. Only students you are allowed to follow appear.")}</p>
      </header>

      {role === "admin" ? <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={tr("Chercher un nom…", "Search a name…")} aria-label={tr("Chercher un nom", "Search a name")} className="h-11 max-w-sm" /> : null}
      {people.isLoading ? <ListSkeleton rows={2} /> : (people.data ?? []).length === 0 ? (
        <EmptyState title={tr("Aucun élève à afficher.", "No student to show.")} hint={role === "parent" ? tr("Liez votre enfant depuis « Mes enfants ».", "Link your child from “My children”.") : tr("Les élèves apparaissent quand ils sont inscrits à vos cours ou classes.", "Students appear when they are enrolled in your courses or classes.")} />
      ) : (
        <Select value={student ?? ""} onValueChange={setStudent}>
          <SelectTrigger className="h-12 max-w-sm" aria-label={tr("Choisir un élève", "Choose a student")}><SelectValue placeholder={tr("Choisir un élève", "Choose a student")} /></SelectTrigger>
          <SelectContent>{(people.data ?? []).map((p) => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name}</SelectItem>)}</SelectContent>
        </Select>
      )}

      {student ? (
        progress.isError ? <ErrorPanel onRetry={() => void progress.refetch()} /> : progress.isLoading ? <ListSkeleton rows={3} /> : rows.length === 0 ? (
          <EmptyState title={tr("Pas encore d'activité.", "No activity yet.")} hint={tr("La progression apparaîtra dès que l'élève aura fait un exercice.", "Progress appears once the student has done an exercise.")} />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-2xl font-bold">{stars}</p><p className="text-xs text-muted-foreground"><Star className="mr-1 inline h-3 w-3 fill-amber-400" />{tr("étoiles", "stars")}</p></div>
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-2xl font-bold">{rows.reduce((n, r) => n + r.p.mastered, 0)}</p><p className="text-xs text-muted-foreground">{tr("exercices réussis", "exercises solved")}</p></div>
              <div className="rounded-xl border border-border bg-card p-3"><p className="text-2xl font-bold">{storiesRead}/{(stories.data ?? []).length}</p><p className="text-xs text-muted-foreground">{tr("histoires lues", "stories read")}</p></div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full min-w-[32rem] text-left text-sm">
                <thead className="bg-muted/50"><tr><th className="p-3">{tr("Module", "Module")}</th><th className="p-3 text-center">{tr("Essayés", "Tried")}</th><th className="p-3 text-center">{tr("Réussis", "Solved")}</th><th className="p-3 text-center">{tr("Étoiles", "Stars")}</th><th className="p-3">{tr("Dernière activité", "Last activity")}</th></tr></thead>
                <tbody>{rows.map(({ p, m }) => <tr key={p.module_slug} className="border-t border-border"><td className="p-3 font-medium">{m!.icon} {moduleTitle(m!, lang)}</td><td className="p-3 text-center">{p.attempted}</td><td className="p-3 text-center">{p.mastered}</td><td className="p-3 text-center">{p.stars}</td><td className="p-3">{p.last_at ? new Date(p.last_at).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB") : "–"}</td></tr>)}</tbody>
              </table>
            </div>
            {needsPractice.length > 0 ? (
              <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:bg-amber-950/20">
                <h2 className="font-semibold">{tr("À encourager : un peu plus d'entraînement", "To encourage: a little more practice")}</h2>
                <p className="mt-1 text-sm">{needsPractice.map((r) => moduleTitle(r.m!, lang)).join(", ")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{tr("Moins de la moitié des exercices essayés sont réussis pour l'instant. Cela décrit l'activité, pas l'élève.", "Fewer than half of the tried exercises are solved so far. This describes the activity, not the student.")}</p>
              </section>
            ) : null}
          </>
        )
      ) : null}

      {student && canRecommend ? (
        <section className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
          <Select value={rec} onValueChange={setRec}>
            <SelectTrigger className="h-11 w-full sm:w-72" aria-label={tr("Activité à recommander", "Activity to recommend")}><SelectValue placeholder={tr("Recommander une activité…", "Recommend an activity…")} /></SelectTrigger>
            <SelectContent>{modules.map((m) => <SelectItem key={m.slug} value={m.slug}>{m.icon} {moduleTitle(m, lang)}</SelectItem>)}</SelectContent>
          </Select>
          <Button className="h-11 gap-2" disabled={!rec} onClick={() => void recommend()}><Send className="h-4 w-4" /> {tr("Envoyer", "Send")}</Button>
        </section>
      ) : null}
    </div>
  );
}
