# Recommandations

Les recommandations sont **transparentes et déterministes** (`lib/learning/recommend.ts`) : mêmes données, même liste. Il n'y
a aucun modèle caché. Chaque recommandation affiche **sa raison**.

## Données utilisées

Niveau de l'élève · préférences (matières, objectifs) · progression par module (essayés, réussis, dernière activité) ·
nombre d'exercices publiés par module et par niveau.

## Règles, dans l'ordre de priorité

| # | Règle | Raison affichée |
| --- | --- | --- |
| 1 | **Continuer** le module travaillé le plus récemment, s'il n'est pas terminé | « Continue où tu t'es arrêté » |
| 2 | **S'entraîner encore** : au moins 5 exercices essayés et moins de la moitié réussis | « Encore un peu d'entraînement » |
| 3 | **Objectifs et matières choisis**, module pas encore commencé : objectif lecture (mieux lire, comprendre, orthographe, écriture) → premier module de lecture ; maths → premier module de maths ; mémoire / concentration → les jeux éducatifs | « Pour mieux lire », « Pour progresser en maths », « Une matière que tu aimes », « Pour ta mémoire et ta concentration » |
| 4 | **La suite logique** d'un module presque maîtrisé (au moins 4 essais et 80 % de réussite) | « La suite logique » |
| 5 | **Départ** : un module de lecture et un de maths | « Pour commencer » |

Si rien n'existe au niveau de l'élève (bibliothèque encore en cours de remplissage), on propose les modules les plus faciles
qui existent plutôt que rien. La liste est limitée à 4 éléments, sans doublon.

### Suite logique entre modules

lettres jumelles → syllabes → mot et image → phrases → compréhension · sons → phrases · je compte → additions →
soustractions → plus grand/plus petit → tables → petits problèmes.

## Choix des exercices d'une série

`lib/learning/session.ts` choisit 8 exercices : uniquement du niveau de l'élève et du niveau en dessous ; d'abord les
exercices **jamais vus**, puis **vus mais pas encore réussis**, puis les réussis (révision) ; du plus facile au plus difficile,
en mélangeant les thèmes. Un module sans exercice à ce niveau reste accessible à son niveau le plus bas, avec la mention
« Ces exercices sont pour un autre niveau : tu peux quand même les essayer ».

## Ce que les recommandations ne font pas

- Elles **n'étiquettent pas** l'élève (aucun « faible », « en difficulté » dans l'interface ou le code, vérifié par test) :
  elles décrivent une activité à pratiquer.
- Elles **n'enferment pas** : l'élève voit et peut ouvrir tous les modules.
- Les préférences sont **facultatives** et modifiables (*Apprendre → Mes préférences*).
