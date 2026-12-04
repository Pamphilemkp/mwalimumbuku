"use client";

import { useState } from "react";
import { Link } from "@/src/lib/next-router";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Home, PartyPopper, RotateCcw, Star } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { Progress } from "@/src/components/ui/progress";
import { useLanguage } from "@/src/i18n/LanguageContext";
import ActivityPlayer from "@/src/components/learning/ActivityPlayer";
import type { AnswerResult, LcActivity } from "@/src/hooks/useLearning";

type Props = {
  activities: LcActivity[];
  title: string;
  backHref: string;
  nextHref?: string | null;
  nextLabel?: string;
  onAgain: () => void;
  submit?: (activityId: string, answer: unknown) => Promise<AnswerResult>;
};

/** A practice session: the activities one after another, a progress bar, and a kind summary at the end. */
export default function SessionRunner({ activities, title, backHref, nextHref, nextLabel, onAgain, submit }: Props) {
  const { tr } = useLanguage();
  const qc = useQueryClient();
  const [index, setIndex] = useState(0);
  const [stars, setStars] = useState(0);
  const [solved, setSolved] = useState(0);
  const [advance, setAdvance] = useState(false);
  const total = activities.length;

  function done(result: AnswerResult) {
    setAdvance(true);
    setStars((n) => n + result.stars);
    if (result.correct) setSolved((n) => n + 1);
    void qc.invalidateQueries({ queryKey: ["lc-progress"] });
    void qc.invalidateQueries({ queryKey: ["lc-activity-progress"] });
  }

  function next() {
    setAdvance(false);
    setIndex((i) => i + 1);
  }

  if (total === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border p-8 text-center">
        <p className="text-lg font-medium">{tr("Il n'y a pas encore d'exercice ici.", "There are no exercises here yet.")}</p>
        <p className="mt-1 text-sm text-muted-foreground">{tr("Choisis une autre activité : de nouveaux exercices arrivent bientôt.", "Pick another activity: new exercises are coming soon.")}</p>
        <Button asChild className="mt-4 h-12"><Link to={backHref}>{tr("Retour au centre d'apprentissage", "Back to the learning center")}</Link></Button>
      </div>
    );
  }

  if (index >= total) {
    return (
      <div className="space-y-5 rounded-2xl border border-primary/30 bg-primary/5 p-6 text-center" role="status">
        <PartyPopper className="mx-auto h-12 w-12 text-primary" />
        <h2 className="font-display text-2xl font-bold">{tr("Bravo, tu as terminé !", "Well done, you finished!")}</h2>
        <p className="text-lg">{tr(`Tu as réussi ${solved} exercice(s) sur ${total}.`, `You solved ${solved} of ${total} exercises.`)}</p>
        <p className="flex items-center justify-center gap-1 text-amber-600" aria-label={`${stars} ${tr("étoiles gagnées", "stars earned")}`}>
          <Star className="h-7 w-7 fill-amber-400" /> <span className="text-xl font-bold text-foreground">{stars}</span>
          <span className="ml-1 text-sm text-muted-foreground">{tr("étoile(s) gagnée(s) dans cette série", "star(s) earned in this set")}</span>
        </p>
        <p className="text-sm text-muted-foreground">{solved < total ? tr("Les exercices difficiles reviendront pour t'entraîner encore. Tu progresses à chaque essai !", "The harder exercises will come back so you can practise more. You improve with every try!") : tr("Continue comme ça !", "Keep it up!")}</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button className="h-12 gap-2 text-base" onClick={onAgain}><RotateCcw className="h-4 w-4" /> {tr("Encore des exercices", "More exercises")}</Button>
          {nextHref ? <Button asChild variant="outline" className="h-12 w-full gap-2 text-base"><Link to={nextHref}>{nextLabel ?? tr("Activité suivante", "Next activity")} <ArrowRight className="h-4 w-4" /></Link></Button> : null}
          <Button asChild variant="ghost" className="h-12 w-full gap-2 text-base"><Link to={backHref}><Home className="h-4 w-4" /> {tr("Centre d'apprentissage", "Learning center")}</Link></Button>
        </div>
      </div>
    );
  }

  const current = activities[index];
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 flex items-center justify-between text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{title}</span>
          <span>{tr(`Question ${index + 1} sur ${total}`, `Question ${index + 1} of ${total}`)}</span>
        </div>
        <Progress value={(index / total) * 100} className="h-3" aria-label={tr(`Question ${index + 1} sur ${total}`, `Question ${index + 1} of ${total}`)} />
      </div>
      <ActivityPlayer key={current.id} activity={current} onDone={done} submit={submit} />
      {advance ? (
        <div className="flex justify-end">
          <Button className="h-12 min-w-40 gap-2 text-base" onClick={next} autoFocus>
            {index + 1 < total ? tr("Question suivante", "Next question") : tr("Voir mon résultat", "See my result")} <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}
