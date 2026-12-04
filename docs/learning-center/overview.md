# Centre d'apprentissage — vue d'ensemble

Le centre d'apprentissage est la partie de Mwalimu Mbuku où l'élève **s'entraîne à lire et à calculer**. Il ajoute une
bibliothèque de contenu partagée, classée par niveau, à ce qui existe déjà (cours des enseignants, jeux, boîte à outils).
Rien de l'existant n'est remplacé.

## Ce que voit l'élève

1. Il se connecte. Le tableau de bord affiche tout en haut la carte **« J'apprends »** : deux gros boutons **Lecture** et
   **Mathématiques**, son niveau, ses étoiles et deux activités recommandées avec la raison.
2. Il touche une activité (par exemple *Les syllabes*) puis **Commencer** : deux touches, aucun formulaire.
3. Une série de 8 exercices : consigne, réponse, **Vérifier**, retour encourageant, question suivante, résultat avec étoiles.

Les **préférences** (matières, objectifs, formats, niveau) sont **facultatives** et modifiables à tout moment ; elles n'ouvrent
ni ne ferment rien, elles ne servent qu'à mieux recommander.

## Contenu

| Partie | Quoi | Où |
| --- | --- | --- |
| Exercices | 688 exercices dans 12 modules (6 de lecture, 6 de mathématiques) | *Apprendre* |
| Bibliothèque de lecture | histoires illustrées par niveau de lecture, taille du texte, lecture à voix haute facultative | *Apprendre → Bibliothèque* |
| Catalogue | ce qui est publié aujourd'hui, par module et par niveau | *Apprendre → Catalogue* (`/dashboard/learn/catalogue`) |
| Guide de l'élève | aide en mots simples | *Apprendre → Comment ça marche ?* |

Le détail module par module est dans [content-catalogue.md](content-catalogue.md).

## Niveaux

Une échelle de travail **N1 à N6** (« Niveau 1 » … « Niveau 6 »). Ce n'est **pas** un programme officiel. Le niveau d'un élève
est, dans cet ordre : son choix dans les préférences, sinon celui qui correspond à la classe active dans son école (si
l'administrateur a relié les rangs de classe aux niveaux), sinon Niveau 1. Un élève voit les exercices de son niveau et du
niveau en dessous (révision). Voir [recommendations.md](recommendations.md).

## Qui fait quoi

| Rôle | Peut |
| --- | --- |
| Élève | faire les exercices **publiés**, lire les histoires publiées, choisir ses préférences, voir sa progression |
| Parent | voir la progression de ses enfants liés (écran *Apprentissage des élèves*) |
| Enseignant | voir la progression des élèves de ses cours/classes, **recommander** une activité, créer des brouillons, relire et approuver |
| Administrateur | tout ce qui précède, **publier**, archiver, configurer la correspondance classes ↔ niveaux |

## Règles de contenu

- Les textes rédigés pour cette bibliothèque (nouveaux exercices, textes de compréhension, histoires, problèmes) sont livrés
  **à relire** : les élèves ne les voient qu'après approbation par un enseignant ou un administrateur et publication par un
  administrateur. Voir [content-authoring.md](content-authoring.md).
- Les exercices issus de la source fournie (syllabes, triplets mot/image, phrases) et les exercices de calcul **calculés
  et vérifiés par des tests** sont publiés d'emblée.
- Aucune affirmation d'alignement sur le programme national congolais n'est faite.

## Pour aller plus loin

[student-guide](student-guide.md) · [teacher-guide](teacher-guide.md) · [administrator-guide](administrator-guide.md) ·
[content-authoring](content-authoring.md) · [recommendations](recommendations.md) · [progress-tracking](progress-tracking.md) ·
[technical-architecture](technical-architecture.md) · [testing](testing.md) · [source-import](source-import.md)
