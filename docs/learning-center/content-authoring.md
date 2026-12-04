# Créer du contenu

## Trois façons d'ajouter du contenu

| Besoin | Moyen | Statut de départ |
| --- | --- | --- |
| Quelques exercices à choix ou une histoire | écran *Gérer les contenus* (enseignant / admin) | brouillon |
| Beaucoup de contenu, avec réponses calculées | code : `lib/learning/content/*` puis `scripts/generate-learning-seed.mts` | à relire ou publié (voir plus bas) |
| Des histoires déjà écrites dans un fichier | `scripts/import-reading-source.mts` (JSON) | à relire |

## Classer un exercice (à faire à chaque création)

1. **Module** : où l'élève va-t-il le trouver ? (si aucun ne convient, voir « Ajouter une matière / un module »).
2. **Niveau** (N1–N6) : le niveau où l'élève le réussira avec un effort normal. Ne mettez pas dans N1 un exercice qui
   suppose des mots que l'élève ne sait pas encore lire.
3. **Difficulté** 1–3 *dans* le niveau : 1 découverte, 2 normal, 3 exigeant.
4. **Thème** : groupe court et stable (« table de 7 », « son an »). Il sert aux filtres (*Choisir une table*).
5. **Objectif** : une phrase (« Reconnaître le son « ou » »).
6. **Consigne** : une phrase d'enfant, à l'impératif (« Touche le bon mot. »).
7. **Explication** : elle est montrée après la bonne réponse ou la deuxième erreur. Elle doit **expliquer**, pas seulement
   répéter la réponse. Elle doit correspondre exactement à la question.
8. **Image** : un emoji (une image légère, sans téléchargement).

## Qualité attendue

- Adapté à l'âge, correct, clair, **sans doublon**, culturellement juste (noms, marchés, école, transport, nourriture et
  nature locaux ; pas de stéréotypes).
- Mathématiques : réponses **calculées**, jamais saisies à la main dans le code ; résultats entiers et positifs quand
  l'activité l'exige. Les tests recalculent chaque réponse (voir [testing.md](testing.md)).
- Ne jamais affirmer qu'un contenu suit le programme officiel sans l'avoir vérifié sur le programme fourni.

## Relecture et publication

Brouillon → *Envoyer en relecture* → (enseignant) *Approuver* → (administrateur) *Publier*. Voir
[administrator-guide.md](administrator-guide.md). **Le contenu généré par une IA est toujours un brouillon / à relire** : il
n'est jamais publié automatiquement.

## Ajouter par le code

Les types sont dans `lib/learning/content/types.ts`. Un exercice est un objet :

```ts
{
  key: "reading-syllables:banane",   // identifiant stable et unique
  module: "reading-syllables",
  kind: "order",                     // choice | order | number
  level: "N1", difficulty: 1,
  topic: "3 syllabes", objective: "Assembler des syllabes pour former un mot",
  instructions: "Touche les syllabes dans le bon ordre…",
  prompt: "Quel est ce mot ?", media: "🍌",
  payload: { tokens: ["na", "ba", "ne"], joiner: "" },   // ce que l'élève voit
  answer: ["ba", "na", "ne"],                            // la clé : jamais envoyée à l'élève
  explanation: "Le mot est « banane » : ba – na – ne.",
  origin: "reference", status: "published", seconds: 30,
}
```

- `choice` : `payload.options` (2 à 6 chaînes uniques, dont la bonne) ; `answer` = la bonne chaîne.
- `order` : `payload.tokens` (les morceaux dans le désordre) ; `answer` = le tableau dans le bon ordre.
- `number` : `answer` = un nombre.
- Texte de compréhension : mettre `payload.passage` et `payload.passageTitle` (le texte est affiché au-dessus de la question).

Après modification : `node --experimental-strip-types scripts/generate-learning-seed.mts` puis
`node --experimental-strip-types scripts/generate-learning-docs.mts` ; `npm test` vérifie que la migration et le catalogue
sont à jour et que chaque réponse est correcte.

> La graine est idempotente (`ON CONFLICT (external_key) DO NOTHING`) : elle **ajoute** les nouveaux exercices mais ne
> modifie pas un exercice déjà en base. Pour corriger un exercice existant, archivez-le et créez-en un nouveau (clé différente).
> Les migrations de graine d'une nouvelle livraison doivent être un **nouveau fichier** ; ne réécrivez pas une migration déjà appliquée.

## Ajouter une matière, un module ou un niveau

| Quoi | Comment |
| --- | --- |
| Module | ajouter une entrée à `MODULES` (`types.ts`) et un générateur d'exercices ; régénérer la graine |
| Matière | `INSERT INTO lc_subjects` dans une migration (le code de matière doit aussi figurer dans les listes autorisées de `lc_preferences.subjects` si les élèves peuvent la choisir) |
| Niveau | `INSERT INTO lc_levels (code 'N7'…)` ; ajouter le code à `LEVELS` dans `lib/learning/levels.ts` |
| Niveau de lecture d'histoire | la colonne `reading_level` accepte 1 à 6 ; créez l'histoire avec ce niveau |
| Type d'exercice | nouveau `kind` : l'ajouter à la contrainte SQL, à `lc_submit_answer`, à `ActivityPlayer` et aux tests |
