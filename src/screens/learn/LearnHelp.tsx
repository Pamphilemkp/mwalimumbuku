"use client";

import { Link } from "@/src/lib/next-router";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/src/i18n/LanguageContext";

/** The student guide, in simple words. It describes only what the platform really does. */
export default function LearnHelp() {
  const { tr } = useLanguage();
  const sections: { title: string; items: string[] }[] = [
    {
      title: tr("Qu'est-ce que le centre d'apprentissage ?", "What is the learning center?"),
      items: [tr("C'est l'endroit où tu t'entraînes à lire et à calculer. Tu y trouves des exercices, des histoires et des jeux.", "It is the place where you practise reading and maths. You find exercises, stories and games."), tr("Tu n'as rien à remplir pour commencer : tout est déjà prêt.", "You do not have to fill in anything to start: everything is ready.")],
    },
    {
      title: tr("Comment trouver la lecture ?", "How do I find reading?"),
      items: [tr("Ouvre « Apprendre » dans le menu. La partie « Lecture » est tout en haut.", "Open “Learn” in the menu. The “Reading” part is at the top."), tr("Touche une carte, par exemple « Les syllabes », puis « Commencer ».", "Tap a card, for example “Syllables”, then “Start”.")],
    },
    {
      title: tr("Comment trouver les mathématiques ?", "How do I find maths?"),
      items: [tr("Dans « Apprendre », descends jusqu'à « Mathématiques ».", "In “Learn”, scroll down to “Mathematics”."), tr("Pour les tables de multiplication, tu peux choisir une seule table (par exemple la table de 6).", "For multiplication tables you can pick one table only (for example the table of 6).")],
    },
    {
      title: tr("Comment faire un exercice ?", "How do I do an exercise?"),
      items: [tr("Lis la consigne. Touche ta réponse, puis touche « Vérifier ».", "Read the instructions. Tap your answer, then tap “Check”."), tr("Si ce n'est pas juste, essaie encore. À la deuxième erreur, on te montre la bonne réponse pour que tu comprennes.", "If it is not right, try again. After the second mistake we show the right answer so you understand."), tr("Les étoiles : 3 si tu réussis du premier coup, 2 au deuxième essai, 1 ensuite. Tu les gagnes une seule fois par exercice.", "Stars: 3 if you get it right first time, 2 on the second try, 1 after that. You earn them once per exercise.")],
    },
    {
      title: tr("Comment utiliser la bibliothèque de lecture ?", "How do I use the reading library?"),
      items: [tr("Choisis une histoire, puis touche « Suite » pour tourner la page.", "Pick a story, then tap “Next” to turn the page."), tr("Tu peux agrandir le texte avec « + » et « − », et l'espacer.", "You can make the text bigger with “+” and “−”, and space it out."), tr("Touche « Écouter » pour entendre la page, si ton appareil le permet. Sinon, tu peux lire sans le son.", "Tap “Listen” to hear the page, if your device allows it. Otherwise you can read without sound.")],
    },
    {
      title: tr("Où voir ma progression ?", "Where do I see my progress?"),
      items: [tr("Sur chaque carte, la barre montre combien d'exercices tu as réussis.", "On each card, the bar shows how many exercises you solved."), tr("Dans « Ma progression », tu vois ton historique.", "In “My progress” you see your history.")],
    },
    {
      title: tr("Comment trouver les activités qui me conviennent ?", "How do I find the activities that suit me?"),
      items: [tr("En haut du centre, « Pour toi » te propose des activités et dit pourquoi.", "At the top of the center, “For you” suggests activities and says why."), tr("Tu peux choisir tes matières et tes objectifs dans « Mes préférences ». Tu peux les changer quand tu veux. Ce n'est pas obligatoire.", "You can choose your subjects and goals in “My preferences”. You can change them whenever you like. It is not required.")],
    },
  ];
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link to="/dashboard/learn" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {tr("Centre d'apprentissage", "Learning center")}</Link>
      <h1 className="font-display text-3xl font-bold">{tr("Comment ça marche ?", "How does it work?")}</h1>
      {sections.map((s) => (
        <section key={s.title} className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-semibold">{s.title}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-lg leading-relaxed">{s.items.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
