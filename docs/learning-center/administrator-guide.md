# Guide de l'administrateur et de la gestion du contenu

L'écran **Gérer les contenus** (`/dashboard/learn/manage`) est réservé aux enseignants et aux administrateurs (contrôlé côté
serveur **et** par la base de données).

## Publier et archiver

Cycle de vie d'un exercice ou d'une histoire :

```
brouillon ──▶ à relire ──▶ approuvé ──▶ publié
                 ▲  │          │           │
                 └──┴──────────┴───────────┘ (retour en relecture : administrateur)
                       tout statut ──▶ archivé ──▶ brouillon (administrateur)
```

| Passage | Qui |
| --- | --- |
| brouillon → à relire | enseignant ou administrateur |
| à relire → approuvé, ou → brouillon | enseignant ou administrateur |
| approuvé → publié, publié/approuvé → à relire | **administrateur** |
| n'importe quel statut → archivé, archivé → brouillon | **administrateur** |

Chaque changement est écrit dans `lc_review_events` (qui, quand, de quel statut à quel statut, note). Les élèves ne voient
que `publié`.

**Raccourcis administrateur** : « Publier tout ce qui est relu » (un module) et « Publier toutes les histoires relues ».
À utiliser **après** avoir relu : ils approuvent puis publient tout ce qui est « à relire » ou « approuvé » dans le périmètre.

## Ce qui est livré « à relire »

Les 249 exercices et les 8 histoires rédigés pour la bibliothèque (lettres jumelles, sons, compréhension, petits problèmes,
phrases et syllabes supplémentaires, mots d'image supplémentaires, histoires). Relisez-les : sens, justesse, niveau,
adéquation culturelle. Ceux de la source fournie et les calculs vérifiés sont déjà publiés.

## Gérer les matières, les modules et les niveaux

| Élément | Où | Comment |
| --- | --- | --- |
| Niveaux (nom, correspondance avec les classes) | *Gérer les contenus → Niveaux* | modifier le rang min/max de classe de chaque niveau |
| Matières, modules, objectifs | table `lc_subjects`, `lc_modules` | ajoutés par migration SQL (voir [technical-architecture.md](technical-architecture.md)) |
| Exercices | *Gérer les contenus → Exercices* | créer des brouillons ; modifier = créer une version et archiver l'ancienne |
| Histoires | *Gérer les contenus → Histoires* | collez les pages (séparées par une ligne vide) |
| Difficulté | à la création | 1 à 3 dans le niveau choisi |
| Traductions | titres et objectifs des modules en français et en anglais (`title_fr/en`, `objective_fr/en`) ; les exercices et histoires sont en français | l'interface de l'application est bilingue |

**Correspondance classes ↔ niveaux.** Par défaut : le rang 1 des niveaux scolaires d'une école ↔ Niveau 1, … rang 6 ↔
Niveau 6. C'est une **hypothèse de départ**, pas une équivalence officielle. Adaptez-la : tant qu'elle ne correspond pas, les
élèves gardent le Niveau 1 ou celui qu'ils choisissent.

## Comprendre les métadonnées

| Champ | Sens |
| --- | --- |
| `module_slug` | le module (Les syllabes…) |
| `level_code` | N1–N6 |
| `difficulty` | 1–3 dans le niveau |
| `topic` | regroupement (« table de 6 », « son ou », « 3 syllabes ») |
| `objective` | l'objectif d'apprentissage visé |
| `kind` | `choice`, `order` ou `number` |
| `origin` | `reference` (source fournie), `computed` (calcul vérifié), `authored` (rédigé), `imported` |
| `status` | brouillon / à relire / approuvé / publié / archivé |
| `reviewed_by`, `reviewed_at` | qui a approuvé ou publié, et quand |
| `est_seconds` | durée estimée |
| `language` | `fr` |

## Vérifier la complétude

*Apprendre → Catalogue* compte, en direct, les exercices **publiés** par module et par niveau et les histoires par niveau de
lecture. Un module à 0 est « bientôt disponible » pour les élèves.

## Ajouter du contenu en masse

Voir [content-authoring.md](content-authoring.md) (script de graine) et [source-import.md](source-import.md) (importer des
histoires depuis un fichier JSON).
