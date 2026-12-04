"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "@/src/lib/next-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Minus, Plus, Square, Volume2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Progress } from "@/src/components/ui/progress";
import { cn } from "@/src/lib/utils";
import { supabase } from "@/src/integrations/supabase/client";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { EmptyState, ErrorPanel, ListSkeleton } from "@/src/components/ui/loading";
import { useStory, useStoryProgress } from "@/src/hooks/useLearning";
import { speak, speechSupported, stopSpeaking } from "@/lib/learning/speech";

const SIZES = ["text-lg", "text-xl", "text-2xl", "text-3xl", "text-4xl"];
const STORAGE_KEY = "mwalimu-reader-size";

function readSize(): number {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(stored) && stored >= 0 && stored < SIZES.length ? stored : 1;
  } catch {
    return 1;
  }
}

/** Splits a page into words and remembers where each starts, so read-aloud can highlight the word being spoken. */
function words(text: string): { word: string; start: number }[] {
  const out: { word: string; start: number }[] = [];
  for (const m of text.matchAll(/\S+/g)) out.push({ word: m[0], start: m.index ?? 0 });
  return out;
}

export default function LearnReader() {
  const { tr } = useLanguage();
  const [params] = useSearchParams();
  const slug = params.get("s") ?? undefined;
  const story = useStory(slug);
  const saved = useStoryProgress();
  if (story.isError) return <ErrorPanel onRetry={() => void story.refetch()} />;
  if (story.isLoading || saved.isLoading) return <ListSkeleton rows={3} />;
  if (!story.data) return <EmptyState title={tr("Cette histoire n'est pas disponible.", "This story is not available.")} hint={tr("Elle est peut-être encore en relecture.", "It may still be under review.")} />;
  const resume = saved.data?.find((p) => p.story_slug === slug);
  return <Reader story={story.data.story} pages={story.data.pages} start={resume && !resume.completed_at ? resume.last_page : 1} />;
}

function Reader({ story, pages, start }: { story: { slug: string; title_fr: string; cover: string }; pages: { page_no: number; body: string; illustration: string }[]; start: number }) {
  const { tr } = useLanguage();
  const qc = useQueryClient();
  const [index, setIndex] = useState(Math.min(Math.max(start, 1), pages.length) - 1);
  const [size, setSize] = useState(readSize);
  const [airy, setAiry] = useState(true);
  const [speaking, setSpeaking] = useState(false);
  const [mark, setMark] = useState(-1);
  const [finished, setFinished] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const page = pages[index];
  const tokens = useMemo(() => words(page.body), [page.body]);
  const supported = speechSupported();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, String(size)); } catch { /* storage unavailable */ } }, [size]);

  async function persist(pageNo: number) {
    const { error } = await supabase.rpc("lc_save_story_progress", { _story: story.slug, _page: pageNo });
    setSaveError(!!error);
    if (!error) void qc.invalidateQueries({ queryKey: ["lc-story-progress"] });
  }

  function go(next: number) {
    stopSpeaking(); setSpeaking(false); setMark(-1);
    if (next >= pages.length) { setFinished(true); void persist(pages.length); return; }
    setIndex(next);
    void persist(next + 1);
    headingRef.current?.focus();
  }

  function listen() {
    if (speaking) { stopSpeaking(); setSpeaking(false); setMark(-1); return; }
    setSpeaking(true);
    speak(page.body, "fr-FR", (char) => setMark(tokens.findIndex((t, i) => char >= t.start && (i === tokens.length - 1 || char < tokens[i + 1].start))), () => { setSpeaking(false); setMark(-1); });
  }

  if (finished) {
    return (
      <div className="space-y-5 rounded-2xl border border-primary/30 bg-primary/5 p-6 text-center" role="status">
        <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
        <h1 className="font-display text-2xl font-bold">{tr("Tu as fini l'histoire !", "You finished the story!")}</h1>
        <p className="text-lg">{story.cover} {story.title_fr}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button asChild className="h-12 w-full gap-2 text-base"><Link to="/dashboard/learn/play?m=reading-comprehension"><BookOpen className="h-4 w-4" /> {tr("Exercices de compréhension", "Comprehension exercises")}</Link></Button>
          <Button asChild variant="outline" className="h-12 w-full text-base"><Link to="/dashboard/learn/library">{tr("Une autre histoire", "Another story")}</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/dashboard/learn/library" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Bibliothèque", "Library")}</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 ref={headingRef} tabIndex={-1} className="font-display text-2xl font-bold outline-none">{story.cover} {story.title_fr}</h1>
        <div className="flex items-center gap-1" role="group" aria-label={tr("Taille du texte", "Text size")}>
          <button type="button" onClick={() => setSize((s) => Math.max(0, s - 1))} disabled={size === 0} className="flex h-11 w-11 items-center justify-center rounded-full border border-border disabled:opacity-40" aria-label={tr("Texte plus petit", "Smaller text")}><Minus className="h-4 w-4" /></button>
          <span className="w-8 text-center text-sm font-semibold" aria-hidden="true">A</span>
          <button type="button" onClick={() => setSize((s) => Math.min(SIZES.length - 1, s + 1))} disabled={size === SIZES.length - 1} className="flex h-11 w-11 items-center justify-center rounded-full border border-border disabled:opacity-40" aria-label={tr("Texte plus grand", "Larger text")}><Plus className="h-4 w-4" /></button>
          <button type="button" onClick={() => setAiry((v) => !v)} aria-pressed={airy} className="ml-1 min-h-11 rounded-full border border-border px-3 text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary/10">{tr("Espacé", "Spaced")}</button>
        </div>
      </div>
      <Progress value={((index + 1) / pages.length) * 100} className="h-2" aria-label={tr(`Page ${index + 1} sur ${pages.length}`, `Page ${index + 1} of ${pages.length}`)} />

      <article className="rounded-3xl border-2 border-border bg-card p-5 sm:p-8" aria-live="polite">
        {page.illustration ? <p className="mb-4 text-center text-7xl" role="img" aria-label={tr("Illustration", "Illustration")}>{page.illustration}</p> : null}
        <p className={cn("font-medium text-foreground", SIZES[size], airy ? "leading-[1.9]" : "leading-snug")}>
          {tokens.map((t, i) => <span key={i} className={cn("rounded px-0.5", i === mark && "bg-amber-200 dark:bg-amber-700")}>{t.word}{" "}</span>)}
        </p>
      </article>

      <div className="flex items-center justify-between gap-2">
        <Button variant="outline" className="h-14 min-w-28 gap-2 text-base" onClick={() => go(index - 1)} disabled={index === 0}><ArrowLeft className="h-5 w-5" /> {tr("Avant", "Back")}</Button>
        {supported ? (
          <Button variant="secondary" className="h-14 gap-2 text-base" onClick={listen} aria-pressed={speaking}>{speaking ? <Square className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />} {speaking ? tr("Arrêter", "Stop") : tr("Écouter", "Listen")}</Button>
        ) : null}
        <Button className="h-14 min-w-28 gap-2 text-base" onClick={() => go(index + 1)}>{index + 1 === pages.length ? tr("Terminer", "Finish") : tr("Suite", "Next")} <ArrowRight className="h-5 w-5" /></Button>
      </div>
      {!supported ? <p className="text-center text-sm text-muted-foreground">{tr("L'écoute n'est pas disponible sur cet appareil. Tu peux lire l'histoire sans le son.", "Read-aloud is not available on this device. You can read the story without sound.")}</p> : null}
      {saveError ? <p role="status" className="text-center text-sm text-muted-foreground">{tr("Ta page n'a pas pu être enregistrée (connexion). Tu peux continuer à lire.", "Your page could not be saved (connection). You can keep reading.")}</p> : null}
    </div>
  );
}
