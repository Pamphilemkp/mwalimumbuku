"use client";

/**
 * Test-only page (copied to app/e2e-harness/phase20/page.tsx by e2e/run.mjs). Mounts the new
 * Phase 20 building blocks with fixed data: exercise panel, lesson videos and loaders.
 * `window.__submitted` records the answers the panel sent, so the spec can check the flow.
 */
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import ExercisePanel, { type PanelExercise } from "@/src/components/ExercisePanel";
import LessonVideo from "@/src/components/LessonVideo";
import { BrandLoader, EmptyState, ErrorPanel, ListSkeleton, PageLoader } from "@/src/components/ui/loading";
import { LanguageProvider, useLanguage } from "@/src/i18n/LanguageContext";

const EXERCISES: PanelExercise[] = [
  { id: "x1", question: "Combien font 6 × 7 ? Une question volontairement longue pour vérifier le retour à la ligne sur un très petit écran de téléphone.", options: ["40", "42", "44", "48"], exercise_type: "multiple_choice", points: 10, attempt_limit: 3 },
  { id: "x2", question: "La Terre est ronde.", options: [], exercise_type: "true_false", points: 5, attempt_limit: 3 },
  { id: "x3", question: "Écrivez la capitale de la RDC.", options: [], exercise_type: "short_answer", points: 10, attempt_limit: 2 },
  { id: "x4", question: "Déjà épuisé : 2 + 2 ?", options: ["3", "4"], exercise_type: "multiple_choice", points: 10, attempt_limit: 2 },
];
const NOW = new Date().toISOString();
const HISTORY = new Map([
  ["x4", [
    { is_correct: false, points_earned: 0, answer: "3", created_at: NOW },
    { is_correct: false, points_earned: 0, answer: "5", created_at: NOW },
  ]],
]);

declare global {
  interface Window { __submitted?: Array<{ id: string; answer: string }> }
}

function Panel() {
  // Like the real screen, the history comes from stored attempts and grows after each answer.
  const [history, setHistory] = useState(HISTORY);
  return (
    <ExercisePanel
      exercises={EXERCISES}
      history={history}
      onSubmit={async (id, answer) => {
        (window.__submitted ??= []).push({ id, answer });
        await new Promise((r) => setTimeout(r, 150));
        const outcome = { is_correct: answer === "42" || answer === "true" || /kinshasa/i.test(answer), points_earned: answer === "42" ? 10 : 0 };
        setHistory((current) => new Map(current).set(id, [...(current.get(id) ?? []), { ...outcome, answer, created_at: new Date().toISOString() }]));
        return outcome;
      }}
    />
  );
}

function LanguageSwitcherForHarness() {
  const { lang, setLang } = useLanguage();
  return (
    <button type="button" data-testid="lang" className="min-h-11 rounded-md border px-4" onClick={() => setLang(lang === "fr" ? "en" : "fr")}>
      {lang === "fr" ? "EN" : "FR"}
    </button>
  );
}

function Harness() {
  const view = useSearchParams().get("view") ?? "components";
  const [, force] = useState(0);
  return (
    <div className="mx-auto max-w-3xl space-y-8 p-3" onClick={() => force((n) => n + 0)}>
      <h1 className="sr-only">Phase 20 components</h1>
      <LanguageSwitcherForHarness />
      {view === "components" ? (
        <>
          <section data-testid="videos" className="space-y-3">
            <LessonVideo url="https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s" title="Vidéo normale" />
            <LessonVideo url="https://youtu.be/dQw4w9WgXcQ" title="Lien court" />
            <LessonVideo url="https://www.youtube.com/shorts/dQw4w9WgXcQ" title="Short" />
            <LessonVideo url="https://example.com/video.mp4" title="Autre lien" />
            <LessonVideo url="javascript:alert(1)" title="Dangereux" />
          </section>
          <Panel />
        </>
      ) : null}
      {view === "loaders" ? (
        <>
          <BrandLoader label="Chargement" />
          <PageLoader label="Chargement" onRetry={() => undefined} delayMs={0} />
          <ListSkeleton rows={3} />
          <EmptyState title="Rien ici" hint="Ajoutez quelque chose." />
          <ErrorPanel message="Une erreur est survenue." onRetry={() => undefined} />
        </>
      ) : null}
    </div>
  );
}

export default function Page() {
  return (
    <LanguageProvider>
      <Suspense>
        <Harness />
      </Suspense>
    </LanguageProvider>
  );
}
