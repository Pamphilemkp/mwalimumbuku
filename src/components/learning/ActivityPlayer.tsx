"use client";

import { useState } from "react";
import { CheckCircle2, Lightbulb, RotateCcw, Star, Volume2, XCircle } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { cn } from "@/src/lib/utils";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { submitAnswer, type AnswerResult, type LcActivity } from "@/src/hooks/useLearning";
import { speak, speechSupported } from "@/lib/learning/speech";

type Props = {
  activity: Pick<LcActivity, "id" | "kind" | "instructions" | "prompt" | "media" | "payload">;
  /** Grades on the server by default; tests inject their own. */
  submit?: (activityId: string, answer: unknown) => Promise<AnswerResult>;
  onDone: (result: AnswerResult) => void;
};

const payloadOf = (activity: Props["activity"]) => (activity.payload ?? {}) as { options?: string[]; tokens?: string[]; joiner?: string; passage?: string; passageTitle?: string };

/**
 * One activity, whatever its kind (choice, ordering, number). The student answers, presses "Check", and the
 * answer is graded by the database. A wrong answer gets encouragement and another try; after the second
 * mistake the correct answer and the explanation are shown so the student learns from it.
 */
export default function ActivityPlayer({ activity, submit = submitAnswer, onDone }: Props) {
  const { tr } = useLanguage();
  const payload = payloadOf(activity);
  const tokens = payload.tokens ?? [];
  const [choice, setChoice] = useState<string | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [number, setNumber] = useState("");
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const joiner = payload.joiner ?? " ";
  const built = picked.map((i) => tokens[i]);
  const ready = activity.kind === "choice" ? choice !== null : activity.kind === "order" ? picked.length === tokens.length : number.trim() !== "";
  const finished = result !== null && (result.correct || result.answer !== null);
  const locked = busy || result?.correct === true;

  const answer: unknown = activity.kind === "choice" ? choice : activity.kind === "order" ? built : number.trim().replace(",", ".");

  async function check() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const outcome = await submit(activity.id, activity.kind === "number" ? Number(answer) : answer);
      setResult(outcome);
      if (outcome.correct || outcome.answer !== null) onDone(outcome);
    } catch {
      setError(tr("Impossible d'envoyer ta réponse. Vérifie ta connexion et réessaie.", "Could not send your answer. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  function retry() {
    setResult(null);
    setChoice(null);
    setPicked([]);
    setNumber("");
  }

  const spoken = [activity.instructions, activity.prompt, ...(activity.kind === "choice" ? (payload.options ?? []) : [])].join(". ");

  return (
    <section className="space-y-4" aria-labelledby={`q-${activity.id}`}>
      {payload.passage ? (
        <article className="rounded-2xl border border-border bg-amber-50/60 p-4 text-lg leading-relaxed text-foreground dark:bg-amber-950/20" aria-label={payload.passageTitle ?? tr("Texte", "Text")}>
          {payload.passageTitle ? <h3 className="mb-2 font-display text-base font-semibold">{payload.passageTitle}</h3> : null}
          <p>{payload.passage}</p>
        </article>
      ) : null}

      <div className="rounded-2xl border border-border bg-card p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm text-muted-foreground">{activity.instructions}</p>
          {speechSupported() ? (
            <button type="button" onClick={() => speak(spoken)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border text-primary" aria-label={tr("Écouter la consigne", "Listen to the instructions")}>
              <Volume2 className="h-5 w-5" />
            </button>
          ) : null}
        </div>
        {activity.media ? (
          <p className="my-3 break-all text-center text-5xl leading-snug sm:text-6xl" role="img" aria-label={tr("Illustration", "Illustration")}>{activity.media}</p>
        ) : null}
        <h2 id={`q-${activity.id}`} className="text-center font-display text-2xl font-bold tracking-wide text-foreground sm:text-3xl">{activity.prompt}</h2>

        {activity.kind === "choice" ? (
          <div role="radiogroup" aria-labelledby={`q-${activity.id}`} className={cn("mt-5 grid gap-3", (payload.options ?? []).length > 3 ? "grid-cols-2" : "grid-cols-1 sm:grid-cols-3")}>
            {(payload.options ?? []).map((option) => {
              const selected = choice === option;
              const isAnswer = finished && result?.answer === option;
              const isWrongPick = result !== null && !result.correct && selected;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={locked}
                  onClick={() => setChoice(option)}
                  className={cn(
                    "flex min-h-14 items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 text-xl font-semibold transition-colors",
                    selected ? "border-primary bg-primary/10" : "border-border bg-background hover:border-primary/50",
                    isAnswer && "border-primary bg-primary/15",
                    isWrongPick && "border-destructive bg-destructive/10",
                  )}
                >
                  {isAnswer ? <CheckCircle2 className="h-5 w-5 text-primary" aria-label={tr("Bonne réponse", "Correct answer")} /> : null}
                  {isWrongPick ? <XCircle className="h-5 w-5 text-destructive" aria-hidden="true" /> : null}
                  <span>{option}</span>
                </button>
              );
            })}
          </div>
        ) : null}

        {activity.kind === "order" ? (
          <div className="mt-5 space-y-4">
            <div className="flex min-h-16 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-primary/5 p-3" aria-label={tr("Ta réponse", "Your answer")} aria-live="polite">
              {picked.length === 0 ? <span className="text-sm text-muted-foreground">{tr("Touche les morceaux ci-dessous pour écrire ta réponse.", "Tap the pieces below to build your answer.")}</span> : null}
              {picked.map((tokenIndex, position) => (
                <button key={`${tokenIndex}-${position}`} type="button" disabled={locked} onClick={() => setPicked((cur) => cur.filter((_, p) => p !== position))} className="min-h-12 rounded-lg border-2 border-primary bg-background px-4 text-xl font-semibold" aria-label={`${tokens[tokenIndex]} — ${tr("retirer", "remove")}`}>
                  {tokens[tokenIndex]}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={tr("Morceaux à placer", "Pieces to place")}>
              {tokens.map((token, i) => (
                <button key={i} type="button" disabled={locked || picked.includes(i)} onClick={() => setPicked((cur) => [...cur, i])} className="min-h-12 rounded-lg border-2 border-border bg-background px-4 text-xl font-semibold disabled:opacity-30">
                  {token}
                </button>
              ))}
            </div>
            {picked.length > 0 && !locked ? (
              <p className="text-center text-lg text-muted-foreground">{built.join(joiner)}</p>
            ) : null}
          </div>
        ) : null}

        {activity.kind === "number" ? (
          <div className="mt-5 flex justify-center">
            <input
              value={number}
              onChange={(e) => setNumber(e.target.value.replace(/[^0-9,.-]/g, "").slice(0, 8))}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void check(); } }}
              inputMode="numeric"
              autoComplete="off"
              disabled={locked}
              aria-label={tr("Ton résultat", "Your result")}
              className="h-16 w-48 rounded-xl border-2 border-border bg-background text-center text-3xl font-bold"
            />
          </div>
        ) : null}
      </div>

      {error ? <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{error}</p> : null}

      {result ? (
        <div role="status" aria-live="polite" className={cn("rounded-2xl border-2 p-4", result.correct ? "border-primary/40 bg-primary/5" : "border-amber-400/60 bg-amber-50 dark:bg-amber-950/20")}>
          {result.correct ? (
            <div className="space-y-2">
              <p className="flex items-center gap-2 font-display text-lg font-bold text-primary"><CheckCircle2 className="h-6 w-6" /> {tr("Bravo, c'est juste !", "Well done, that is right!")}</p>
              {result.stars > 0 ? (
                <p className="flex items-center gap-1 text-amber-600" aria-label={`${result.stars} ${tr("étoiles gagnées", "stars earned")}`}>
                  {Array.from({ length: result.stars }, (_, i) => <Star key={i} className="h-6 w-6 fill-amber-400" />)}
                  <span className="ml-2 text-sm text-foreground">{tr(`+${result.stars} étoile(s)`, `+${result.stars} star(s)`)}</span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">{tr("Tu avais déjà gagné les étoiles de cet exercice.", "You already earned the stars for this exercise.")}</p>
              )}
            </div>
          ) : (
            <p className="flex items-center gap-2 font-display text-lg font-bold text-amber-800 dark:text-amber-200"><Lightbulb className="h-6 w-6" /> {result.answer === null ? tr("Pas tout à fait. Regarde bien et essaie encore !", "Not quite. Look carefully and try again!") : tr("Ce n'est pas la bonne réponse. Regardons ensemble.", "That is not the right answer. Let's look together.")}</p>
          )}
          {finished ? (
            <div className="mt-2 space-y-1 text-base text-foreground">
              {!result.correct && result.answer !== null ? (
                <p><span className="font-semibold">{tr("La bonne réponse :", "The right answer:")}</span> {Array.isArray(result.answer) ? (result.answer as string[]).join(joiner) : String(result.answer)}</p>
              ) : null}
              {result.explanation ? <p>{result.explanation}</p> : null}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {result && !finished ? (
          <Button type="button" variant="outline" className="h-12 gap-2 text-base" onClick={retry}>
            <RotateCcw className="h-4 w-4" /> {tr("Réessayer", "Try again")}
          </Button>
        ) : null}
        {!finished ? (
          <Button type="button" className="h-12 min-w-40 text-base" onClick={() => void check()} disabled={!ready || busy || (result !== null && !finished)} loading={busy}>
            {tr("Vérifier", "Check")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
