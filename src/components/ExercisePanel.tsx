"use client";

import { useState } from "react";
import { format } from "date-fns";
import { fr, enUS } from "date-fns/locale";
import { CheckCircle2, ChevronDown, RotateCcw, Trophy, XCircle } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Progress } from "@/src/components/ui/progress";
import { cn } from "@/src/lib/utils";
import { useLanguage } from "@/src/i18n/LanguageContext";
import { exerciseStatus, lessonSummary, type AttemptRow } from "@/lib/assessment/progress";

export type PanelExercise = {
  id: string;
  question: string;
  options: unknown;
  exercise_type: string;
  points: number;
  attempt_limit?: number | null;
};

export type AnswerOutcome = { is_correct: boolean; points_earned: number };

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

/**
 * The exercises of a lesson. Every number shown (attempts used, attempts left, points, history)
 * comes from the stored attempts; the grading itself happens on the server in check_answer, so
 * the answer key never reaches the browser and attempt limits cannot be bypassed from here.
 */
export default function ExercisePanel({
  exercises,
  history,
  onSubmit,
}: {
  exercises: PanelExercise[];
  history: Map<string, AttemptRow[]>;
  onSubmit: (exerciseId: string, answer: string) => Promise<AnswerOutcome>;
}) {
  const { t, lang } = useLanguage();
  const u = t.exerciseUi;
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<Record<string, AnswerOutcome>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<string | null>(null);

  const statuses = exercises.map((exercise) => exerciseStatus(history.get(exercise.id), exercise.attempt_limit));
  const summary = lessonSummary(statuses, exercises.reduce((sum, exercise) => sum + exercise.points, 0));
  const limit = statuses[0]?.limit ?? 3;

  async function submit(exercise: PanelExercise) {
    const answer = (drafts[exercise.id] ?? "").trim();
    if (!answer || busy.has(exercise.id)) return;
    setBusy((current) => new Set(current).add(exercise.id));
    setErrors((current) => ({ ...current, [exercise.id]: "" }));
    try {
      const outcome = await onSubmit(exercise.id, answer);
      setFeedback((current) => ({ ...current, [exercise.id]: outcome }));
    } catch (error) {
      const message = String((error as { message?: string })?.message ?? "");
      setErrors((current) => ({ ...current, [exercise.id]: /attempt limit/i.test(message) ? u.limitError : u.sendError }));
    } finally {
      setBusy((current) => {
        const next = new Set(current);
        next.delete(exercise.id);
        return next;
      });
    }
  }

  const typeLabel = (type: string) =>
    ({ multiple_choice: u.typeMc, true_false: u.typeTf, short_answer: u.typeShort, fill_blank: u.typeFill, matching: u.typeMatch })[type] ?? u.typeShort;

  return (
    <section className="mt-6 space-y-4" aria-labelledby="exercises-heading">
      <header className="space-y-3 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id="exercises-heading" className="font-display text-lg font-semibold text-foreground">{u.title}</h3>
          <p className="text-sm font-medium text-foreground">{fill(u.progress, { done: summary.finished, total: summary.total })} · {fill(u.pointsSoFar, { n: summary.points })}</p>
        </div>
        <Progress value={summary.total ? (summary.finished / summary.total) * 100 : 0} className="h-2" aria-label={fill(u.progress, { done: summary.finished, total: summary.total })} />
        <p className="text-sm text-muted-foreground">{u.instructions} {fill(u.attemptsRule, { n: limit })}</p>
      </header>

      {exercises.map((exercise, index) => {
        const status = statuses[index];
        const shown = feedback[exercise.id];
        const rawOptions = Array.isArray(exercise.options) ? (exercise.options as unknown[]).map(String) : [];
        const options = exercise.exercise_type === "true_false" && rawOptions.length === 0 ? ["true", "false"] : rawOptions;
        const choice = options.length > 0 && exercise.exercise_type !== "short_answer" && exercise.exercise_type !== "fill_blank" && exercise.exercise_type !== "matching";
        // After a wrong answer the learner sees the feedback until they choose to try again.
        const reviewing = Boolean(shown) || status.finished;
        const wrongButCanRetry = Boolean(shown) && !shown.is_correct && status.remaining > 0;
        const isBusy = busy.has(exercise.id);
        const rows = history.get(exercise.id) ?? [];
        const locale = lang === "fr" ? fr : enUS;
        const optionLabel = (value: string) => (value === "true" ? u.yes : value === "false" ? u.no : value);

        return (
          <article
            key={exercise.id}
            className={cn(
              "rounded-2xl border p-4 sm:p-5",
              status.correct ? "border-primary/40 bg-primary/5" : status.finished ? "border-destructive/30 bg-destructive/5" : "border-border bg-card",
            )}
          >
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary">{fill(u.question, { i: index + 1, n: exercises.length })}</span>
              <span>{typeLabel(exercise.exercise_type)}</span>
              <span aria-hidden="true">·</span>
              <span>{fill(u.points, { n: exercise.points })}</span>
              <span className="ml-auto">{status.finished ? "" : fill(u.attempt, { i: Math.min(status.attempts + 1, status.limit), n: status.limit })}</span>
            </div>

            <p className="text-base font-medium leading-relaxed text-foreground">{exercise.question}</p>

            {!reviewing ? (
              <fieldset className="mt-4" disabled={isBusy}>
                <legend className="sr-only">{exercise.question}</legend>
                {choice ? (
                  <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={exercise.question}>
                    {options.map((option, optionIndex) => {
                      const selected = drafts[exercise.id] === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          onClick={() => setDrafts((current) => ({ ...current, [exercise.id]: option }))}
                          className={cn(
                            "flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors active:bg-primary/10",
                            selected ? "border-primary bg-primary/10 font-medium text-foreground ring-2 ring-primary/30" : "border-border bg-background hover:border-primary/50",
                          )}
                        >
                          <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold", selected ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>
                            {String.fromCharCode(65 + optionIndex)}
                          </span>
                          <span className="min-w-0 break-words">{optionLabel(option)}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div>
                    <label htmlFor={`answer-${exercise.id}`} className="mb-1.5 block text-sm font-medium text-foreground">{u.yourAnswer}</label>
                    <input
                      id={`answer-${exercise.id}`}
                      value={drafts[exercise.id] ?? ""}
                      onChange={(event) => setDrafts((current) => ({ ...current, [exercise.id]: event.target.value }))}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          void submit(exercise);
                        }
                      }}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="send"
                      maxLength={2000}
                      className="h-12 w-full rounded-xl border border-border bg-background px-4 text-base"
                      placeholder={exercise.exercise_type === "matching" ? "cat=chat|dog=chien" : ""}
                    />
                    {exercise.exercise_type === "matching" ? <p className="mt-1.5 text-xs text-muted-foreground">{u.hintMatching}</p> : null}
                  </div>
                )}
                {errors[exercise.id] ? <p role="alert" className="mt-3 text-sm text-destructive">{errors[exercise.id]}</p> : null}
                <Button
                  type="button"
                  className="mt-4 h-12 w-full gap-2 text-base sm:w-auto sm:px-8"
                  disabled={!(drafts[exercise.id] ?? "").trim()}
                  loading={isBusy}
                  onClick={() => void submit(exercise)}
                >
                  {isBusy ? u.checking : u.validate}
                </Button>
                {choice && !(drafts[exercise.id] ?? "") ? <p className="mt-2 text-xs text-muted-foreground">{u.pickOne}</p> : null}
              </fieldset>
            ) : null}

            {reviewing ? (
              <div role="status" aria-live="polite" className="mt-4 space-y-2">
                {(shown ? shown.is_correct : status.correct) ? (
                  <p className="flex flex-wrap items-center gap-2 font-medium text-primary">
                    <CheckCircle2 className="h-5 w-5" /> {u.correct}
                    {shown && shown.points_earned > 0 ? <span className="text-sm">{fill(u.earned, { n: shown.points_earned })}</span> : <span className="text-sm font-normal text-muted-foreground">{status.points > 0 ? u.alreadyEarned : ""}</span>}
                  </p>
                ) : (
                  <div className="space-y-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-destructive">
                      <XCircle className="h-5 w-5" /> {u.incorrect}
                      {shown && shown.points_earned > 0 ? <span className="text-sm">{fill(u.earned, { n: shown.points_earned })}</span> : null}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {status.remaining > 0 ? `${u.incorrectHint} ${status.remaining === 1 ? u.attemptsLeftOne : fill(u.attemptsLeft, { n: status.remaining })}` : u.limitReached}
                    </p>
                  </div>
                )}
                {wrongButCanRetry ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 gap-2"
                    onClick={() => {
                      setFeedback((current) => {
                        const next = { ...current };
                        delete next[exercise.id];
                        return next;
                      });
                      setDrafts((current) => ({ ...current, [exercise.id]: "" }));
                    }}
                  >
                    <RotateCcw className="h-4 w-4" /> {u.retry}
                  </Button>
                ) : null}
              </div>
            ) : null}

            {rows.length > 0 ? (
              <div className="mt-4 border-t border-border pt-3">
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between text-sm font-medium text-muted-foreground"
                  aria-expanded={open === exercise.id}
                  onClick={() => setOpen(open === exercise.id ? null : exercise.id)}
                >
                  <span>{u.history} ({rows.length})</span>
                  <ChevronDown className={cn("h-4 w-4 transition-transform motion-reduce:transition-none", open === exercise.id && "rotate-180")} />
                </button>
                {open === exercise.id ? (
                  <ol className="mt-1 space-y-2">
                    {[...rows].sort((a, b) => a.created_at.localeCompare(b.created_at)).map((row, rowIndex) => (
                      <li key={`${row.created_at}-${rowIndex}`} className="flex items-start gap-2 rounded-lg bg-muted/50 px-3 py-2 text-sm">
                        {row.is_correct ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />}
                        <span className="min-w-0 flex-1 break-words">{row.answer}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">{format(new Date(row.created_at), "dd MMM HH:mm", { locale })}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
            ) : null}
          </article>
        );
      })}

      {summary.complete ? (
        <div role="status" className="flex items-center gap-3 rounded-2xl border border-primary/30 bg-primary/10 p-4">
          <Trophy className="h-8 w-8 shrink-0 text-primary" />
          <div>
            <p className="font-display font-semibold text-foreground">{u.summaryTitle}</p>
            <p className="text-sm text-muted-foreground">{fill(u.summaryBody, { ok: summary.solved, total: summary.total, pts: summary.points })}</p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
