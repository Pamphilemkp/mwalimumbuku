# Suivi de la progression

La progression est **dans la base de données** (Supabase), jamais dans le navigateur. Le seul réglage gardé dans le navigateur
est la taille du texte du lecteur (`localStorage`, confort d'affichage).

## Ce qui est enregistré

| Table | Contenu | Qui écrit |
| --- | --- | --- |
| `lc_attempts` | chaque réponse : exercice, numéro d'essai, réponse, juste ou non, étoiles gagnées, date | la fonction `lc_submit_answer` uniquement |
| `lc_progress` | par élève et exercice : essais, réponses justes, **meilleures étoiles**, première réussite, dernière activité | `lc_submit_answer` uniquement |
| `lc_story_progress` | par élève et histoire : dernière page, date de fin | `lc_save_story_progress` uniquement |
| `lc_preferences` | niveau choisi, matières, objectifs, formats | l'élève, avec des valeurs prédéfinies (contraintes SQL) |
| `lc_review_events` | historique de relecture du contenu | `lc_set_status` |

Un élève peut **lire** ses propres lignes ; il ne peut **écrire** ni `lc_attempts` ni `lc_progress` directement (aucun droit
d'écriture) : tout passe par les fonctions ci-dessous.

## Règles de notation (étoiles)

Calculées par la base de données, pas par le navigateur :

- bonne réponse au 1er essai : **3 étoiles** ; au 2e : **2** ; ensuite : **1** ;
- les étoiles d'un exercice ne sont attribuées **qu'une fois** (refaire l'exercice n'ajoute rien) ;
- une mauvaise réponse ne retire rien ;
- une réponse n'est acceptée que pour un exercice **publié** ; un score envoyé par le client est ignoré (il n'existe pas de
  paramètre « score » : la fonction reçoit seulement la réponse) ;
- un verrou par élève et exercice empêche qu'un double envoi simultané compte deux fois.

La bonne réponse **et l'explication** ne sont montrées qu'après une bonne réponse ou à la **deuxième erreur** : la colonne `explanation` n'est pas lisible par l'API, de sorte qu'un élève ne peut pas la lire dans le réseau avant de répondre.

## Lecture de la progression

`lc_progress_for(élève)` renvoie, par module : exercices essayés, réponses justes, étoiles, exercices réussis, dernière
activité. Il répond à : l'élève lui-même, un administrateur, un **parent lié**, un **enseignant** d'un cours ou d'une classe de
l'élève. Pour tout autre : erreur « not allowed ». `lc_stories_progress_for` suit la même règle pour les histoires.

## Lien avec l'existant

- Les étoiles du centre d'apprentissage sont **séparées** des points d'exercices de cours (`results.points_earned`), de l'XP des
  jeux (`reward_ledger`) et des notes de devoirs : elles ne sont jamais additionnées entre elles. Aucun système concurrent
  n'écrase les anciens ; les écrans existants (points, badges, jeux) ne changent pas.
- Les parents et enseignants lisent la progression sur l'écran *Apprentissage des élèves*.
