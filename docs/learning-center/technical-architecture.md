# Architecture technique

## Vue d'ensemble

```
lib/learning/content/*  ──(scripts/generate-learning-seed.mts)──▶  supabase/migrations/…_learning_center_seed.sql
        │                                                                      │
        └─ tests de contenu                                                    ▼
                                                              Supabase (Postgres, RLS, fonctions)
                                                                               ▲
src/hooks/useLearning.ts ── react-query ──▶ tables en lecture + RPC ───────────┘
src/screens/learn/*  ·  src/components/learning/*
```

Même application Next.js (App Router) et même Supabase qu'avant ; pas de nouveau service.

## Routes

| Route | Écran | Accès |
| --- | --- | --- |
| `/dashboard/learn` | `LearnHome` : pour toi, lecture, maths, liens | tous les rôles connectés |
| `/dashboard/learn/module?m=<slug>` | `LearnModule` : objectif, thèmes, Commencer | idem |
| `/dashboard/learn/play?m=<slug>&topic=<thème>` | `LearnPlay` → `SessionRunner` → `ActivityPlayer` | idem |
| `/dashboard/learn/library`, `/library/read?s=<slug>` | `LearnLibrary`, `LearnReader` | idem |
| `/dashboard/learn/preferences`, `/help`, `/catalogue` | préférences, guide, catalogue | idem |
| `/dashboard/learn/manage` | `LearnManage` | enseignant, administrateur (contrôle serveur `requireAccess` + base) |
| `/dashboard/learn/progress` | `LearnProgress` | enseignant, parent, administrateur |

Le tableau de bord de l'élève (`StudentHome`) affiche `LearningHomeCard`.

## Schéma (migration `20261204120000_learning_center.sql`)

| Table | Rôle |
| --- | --- |
| `lc_subjects`, `lc_levels`, `lc_modules` | référentiel : matières, échelle N1–N6 (avec correspondance `grade_sort_min/max` vers `grade_levels.sort_order`), modules |
| `lc_activities` | exercices : niveau, difficulté, thème, objectif, `payload` (ce que voit l'élève), statut, origine, auteur, relecteur |
| `lc_activity_keys` | **clés de réponse** ; RLS activé, aucune politique, aucun droit : illisible par l'API |
| `lc_stories`, `lc_story_pages` | histoires et pages |
| `lc_attempts`, `lc_progress`, `lc_story_progress` | tentatives et progression (écriture par fonctions seulement) |
| `lc_preferences` | préférences de l'élève (valeurs prédéfinies par contraintes `CHECK`) |
| `lc_review_events` | journal de relecture |
| vue `lc_module_counts` | nombre d'exercices publiés par module/niveau/type (`security_invoker`) |

Relations : un **élève** (`auth.users`) a des `lc_attempts`/`lc_progress` sur des `lc_activities`, qui appartiennent à un
`lc_modules`, lui-même rattaché à une `lc_subjects`, et ont un `level_code` (`lc_levels`). Le niveau d'un élève vient de
`lc_preferences.level_code` ou de `student_enrollments → classes → grade_levels.sort_order` (tables multi-écoles existantes)
via `lc_student_level()`. Les cours, `results`, jeux et récompenses existants ne sont pas modifiés.

## Fonctions (toutes `SECURITY DEFINER`, `search_path` fixé, `anon` sans accès)

| Fonction | Rôle |
| --- | --- |
| `lc_submit_answer(activité, réponse)` | note côté serveur, enregistre, attribue les étoiles une fois |
| `lc_save_story_progress(histoire, page)` | valide la page, marque la fin à la dernière page, ne « dé-termine » jamais |
| `lc_set_status(type, réf, vers, note)` | change le statut selon le rôle, journalise |
| `lc_publish_reviewed(module)`, `lc_publish_stories()` | publication en lot (administrateur) |
| `lc_create_activity(…)`, `lc_create_story(…)` | création en brouillon par un enseignant/administrateur, avec validation |
| `lc_get_key(activité)` | clé de réponse **et explication** pour la relecture (enseignant/administrateur seulement) |
| `lc_progress_for(élève)`, `lc_stories_progress_for(élève)` | progression, avec contrôle d'accès |
| `lc_recommend_module(élève, module, message)` | notification de recommandation (enseignant/administrateur, élève visible) |
| `lc_student_level()`, `lc_can_view_student()`, `lc_is_admin()`, `lc_is_educator()` | utilitaires |

## Politiques RLS

- Référentiel : lecture pour tout utilisateur connecté ; `lc_levels` modifiable (3 colonnes de nom/correspondance) par l'administrateur.
- `lc_activities`, `lc_stories` : un élève ne lit que `published` ; la colonne **`explanation` n'est lisible par personne via l'API** (elle révèle souvent la réponse) : elle est renvoyée par `lc_submit_answer` après une bonne réponse ou la 2e erreur, et par `lc_get_key` aux éducateurs. Les clients doivent donc lister les colonnes (`select(...)`), pas `select *` ; un enseignant lit aussi les contenus non archivés ; l'auteur lit les siens.
- Tables de progression : lecture limitée à `user_id = auth.uid()`.
- `lc_preferences` : lecture/écriture de ses propres lignes seulement.
- `lc_review_events` : lecture par les enseignants/administrateurs.
- Aucune table de contenu ni de progression n'a de droit `INSERT/UPDATE/DELETE` pour `authenticated`, sauf `lc_preferences`.

## Moteur d'exercices

`ActivityPlayer` gère trois types : `choice` (boutons radio), `order` (morceaux à toucher, zone de réponse), `number`
(saisie numérique). Un seul composant, un seul cycle : consigne → réponse → **Vérifier** → réponse du serveur → retour
encourageant → réessayer ou continuer. La réponse correcte n'arrive du serveur qu'après une bonne réponse ou la deuxième
erreur. Accessibilité : rôles ARIA (`radiogroup`, `radio`), zones `aria-live`, cibles tactiles ≥ 48 px, correct/incorrect
signalés par une icône et un texte (pas par la couleur seule), lecture à voix haute facultative (`lib/learning/speech.ts`,
détectée, jamais obligatoire).

## Données côté client (hors ligne réduit)

`useLearning.ts` : catalogue mis en cache 10 minutes ; une seule requête par liste ; états de chargement, d'erreur avec
**Réessayer** et vides pour chaque écran (`QueryState`/`ErrorPanel`/`ListSkeleton`). Pas de bibliothèque ajoutée.
Aucune donnée d'identité n'est envoyée à des services tiers.

## Ajouter / étendre en sécurité

1. Nouvelle table → RLS activé + politiques + test dans `supabase/tests/` ; ne donner d'écriture que par fonction.
2. Mettre à jour `src/integrations/supabase/types.ts` (le test `types-coverage` échoue sinon).
3. Chaque mutation sensible passe par une fonction qui vérifie `auth.uid()` et le rôle.
4. Toute nouvelle chaîne visible : bilingue via `tr("fr", "en")` ; `npm test` échoue sinon.
