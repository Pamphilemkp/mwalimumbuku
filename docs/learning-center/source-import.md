# Importer la source « Je lis, je progresse »

## État actuel — à lire

Le fichier de référence **`indexbfrom claude.html`** (« Je lis, je progresse ») et le PDF qui l'accompagne **n'étaient pas
disponibles** dans le dépôt ni dans l'environnement de développement. Ils n'ont donc **pas** été lus ni importés.

Ce qui a été repris de la **liste fournie dans la demande** (mots, syllabes, triplets, phrases) :

- *Les syllabes* : les 20 mots (ba-na-ne … per-ro-quet), découpés exactement comme fournis ;
- *Le mot et l'image* : les 18 triplets (poisson / poison / boisson … souris / sourire / sourcil) ;
- *Les phrases* : les 20 phrases ;
- les titres et objectifs des 12 modules.

Ce qui **n'a pas pu être repris tel quel** parce qu'il n'était que résumé :

- les **dix textes de compréhension** et leurs questions : dix textes sur les mêmes situations ont été **rédigés pour la
  bibliothèque** (à relire), ils ne sont pas les textes d'origine ;
- les **histoires illustrées des niveaux de lecture 1 et 2** : huit histoires originales ont été rédigées (à relire) ; les
  histoires de la source ne sont pas importées ;
- les listes de mots des *lettres jumelles* et des *sons* : vocabulaire écrit pour la bibliothèque (à relire).

Tout ce contenu rédigé est **« à relire »** et n'est montré aux élèves qu'après approbation et publication.

## Importer la source quand elle est disponible

1. Extraire le contenu en JSON (une personne ou un script d'extraction) au format ci-dessous.
2. Générer la migration (le script **valide tout le fichier** avant d'écrire quoi que ce soit) :

   ```bash
   node --experimental-strip-types scripts/import-reading-source.mts source.json > supabase/migrations/20261210120000_import_reading.sql
   ```

3. Appliquer la migration (`supabase db push`), puis relire et publier depuis **Apprendre → Gérer les contenus**.

Le contenu importé a `origin = 'imported'` et le statut **à relire**. Les identifiants sont stables (`ON CONFLICT DO NOTHING`) :
relancer l'import n'écrase rien.

### Format du fichier JSON

```json
{
  "stories": [
    {
      "slug": "le-ballon-de-kiese",
      "title": "Le ballon de Kiese",
      "summary": "Une phrase de résumé.",
      "cover": "⚽",
      "readingLevel": 1,
      "level": "N1",
      "pages": [{ "body": "Kiese a un ballon rouge.", "illustration": "⚽" }]
    }
  ],
  "passages": [
    {
      "slug": "kiese-au-marche",
      "title": "Kiese va au marché",
      "emoji": "🧺",
      "level": "N2",
      "text": "Ce matin, Kiese va au marché…",
      "questions": [
        { "prompt": "Avec qui va-t-elle au marché ?", "options": ["Sa maman", "Son papa", "Sa maîtresse"], "answer": "Sa maman", "explanation": "Le texte dit : « avec sa maman »." }
      ]
    }
  ]
}
```

Règles vérifiées par le script : `slug` en minuscules/chiffres/tirets (3 à 80), `readingLevel` de 1 à 6 (**aucun niveau n'est
inventé** : n'utilisez que les niveaux qui existent dans la source), 1 à 40 pages de 1200 caractères au plus, 2 à 6 options
distinctes par question et une bonne réponse parmi elles.

## Pourquoi pas un lecteur HTML automatique ?

La structure du fichier HTML n'étant pas connue, écrire un analyseur « à l'aveugle » aurait produit du contenu faux. Le format
JSON ci-dessus est volontairement simple ; il peut être produit à partir du HTML dès que le fichier est disponible.
