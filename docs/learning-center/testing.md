# Tests du centre d'apprentissage

Tout se lance avec `npm test` (tests unitaires et base de données) et `node e2e/run.mjs <spec>` (navigateur).

## 1. Contenu (`lib/learning/content.test.mts`)

Vérifie **chaque exercice** sans trusted input :

- clés uniques, niveaux connus, longueurs compatibles avec les contraintes SQL, niveau de chaque exercice dans la plage de son module ;
- `choice` : options uniques, la bonne réponse parmi elles ; `order` : morceaux = réponse, jamais déjà dans l'ordre ; `number` : réponse numérique ;
- **lettres jumelles** : la lettre manquante complète bien le mot illustré ;
- **syllabes** : les 20 mots de la source, découpés comme fournis ; **mot/image** : les 18 triplets ; **phrases** : les 20 phrases ;
- **sons** : le bon mot contient le son, aucun mauvais mot ne le contient ni ne contient un son confondable ;
- **compréhension** : 10 textes × 3 questions ;
- **mathématiques** : comptage = nombre d'images ; additions et soustractions recalculées (jamais négatives, dans la plage annoncée) ; comparaisons ;
  les 100 produits des tables 1–10 ; problèmes recalculés **indépendamment** du générateur, résultats entiers positifs ;
- **politique de publication** : le contenu rédigé est « à relire », seul le contenu source/calculé est publié ;
- **histoires** : seuls les niveaux de lecture 1 et 2 existent (aucun niveau 3 inventé).

## 2. Logique (`lib/learning/learning.test.mts`)

Niveaux autorisés ; choix des 8 exercices (niveau, non vus d'abord, thème, module sans exercice au niveau) ; recommandations
(départ, objectif lecture, continuer, s'entraîner encore sans étiquette, suite logique, jeux pour mémoire/concentration,
déterminisme).

## 3. Base de données (`supabase/tests/learning-center.test.mts`, `full-chain.test.mts`)

Sur Postgres (PGlite) avec **toutes** les migrations :

- la graine committée est exactement celle que génère le script ; tous les exercices et clés sont chargés ;
- un élève ne voit que le publié, ne lit jamais une clé ; `lc_get_key` le refuse ;
- notation serveur : 3 / 2 / 0 étoiles, une seule fois ; réponse révélée à la 2e erreur ; formats invalides refusés ; réponse à un contenu non publié refusée ;
- aucune écriture directe dans `lc_attempts` / `lc_progress` ; un élève ne lit que sa progression ;
- rapports : élève, parent lié, enseignant du cours, administrateur **oui** ; autre élève, parent non lié, autre enseignant, inconnu **non** ;
- cycle de relecture : droits de chaque rôle, journal, publication seulement par l'administrateur ;
- création : validation, réservée aux éducateurs ; publication en lot réservée à l'administrateur ;
- préférences : valeurs prédéfinies, propres lignes seulement ; niveau selon la classe de l'école ;
- histoires : page hors limites refusée, fin à la dernière page, jamais « dé-terminée » ;
- `rls-coverage.test.mts` : toutes les tables du schéma public ont RLS ; `types-coverage.test.mts` : les types couvrent le code.

## 4. Navigateur (Chromium, émulation d'appareils — pas de vrais appareils)

Contre un faux Supabase qui sert le **vrai contenu** et rejoue les règles des fonctions SQL :

| Spec | Couvre |
| --- | --- |
| `mobile/learning.spec.mjs` (élève) | carte « J'apprends » (Lecture/Maths en deux touches), niveau, recommandations avec raison, série complète de 8 syllabes (24 étoiles), mauvaise réponse → encouragement puis réponse révélée, saisie de nombre, préférences enregistrées et leur effet, bibliothèque vide pour l'élève, accès refusé à la gestion, panne réseau → **Réessayer**, 6 tailles d'écran × 8 écrans sans débordement et cibles tactiles ≥ 40 px |
| `mobile/learning-admin.spec.mjs` (administrateur) | relecture (réponse visible, approuver, publier), publication en lot, histoires publiées → bibliothèque (niveaux 1 et 2), lecteur (taille du texte, écoute ou repli, 5 pages, fin, progression), formulaire de nouvel exercice, correspondance des niveaux, progression d'un élève, recommandation envoyée, catalogue, **une série complète répondue juste dans chacun des 12 modules (choix, ordre, nombre saisi, texte de compréhension)** |
| `mobile/responsive.spec.mjs`, `public`, `signup`, `games`, `toolbox` | non-régression des écrans existants |

Lancement (exemple) :

```bash
FAKE_ROLE=student node --experimental-strip-types e2e/mobile/fake-supabase.mjs &
NEXT_PUBLIC_SUPABASE_URL=http://localhost:3999 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=test-key \
  node --experimental-strip-types e2e/run.mjs mobile/learning.spec.mjs
```

(`FAKE_ROLE=admin` pour la spec administrateur ; redémarrer le faux serveur entre deux specs car il garde l'état en mémoire.)

## Ce qui n'est pas testé ici

Le vrai projet Supabase hébergé (migrations à appliquer), la voix de synthèse sur de vrais appareils, de vrais téléphones et
réseaux 2G/3G, et l'avis pédagogique d'un enseignant sur le contenu rédigé.
