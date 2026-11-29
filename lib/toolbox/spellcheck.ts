/**
 * Offline French spelling helper: it finds frequent missing accents and
 * contractions in school writing. It is a list, not a full dictionary, and
 * the interface says so. Words that are valid on their own ("a", "ou") are
 * deliberately absent because flagging them is wrong far more often than not.
 */

export const COMMON_ERRORS: Readonly<Record<string, string>> = {
  apres: "après", etre: "être", eleve: "élève", eleves: "élèves", ecole: "école", ecoles: "écoles",
  francais: "français", tres: "très", pere: "père", mere: "mère", frere: "frère",
  probleme: "problème", problemes: "problèmes", numero: "numéro", numeros: "numéros",
  reponse: "réponse", reponses: "réponses", repondre: "répondre", lecon: "leçon", lecons: "leçons",
  garcon: "garçon", ca: "ça", deja: "déjà", bientot: "bientôt", controle: "contrôle", hopital: "hôpital",
  interessant: "intéressant", differant: "différent", differend: "différend", different: "différent",
  differents: "différents", cest: "c'est", jai: "j'ai", na: "n'a",
  ecrire: "écrire", ecoute: "écoute", ecouter: "écouter", etudier: "étudier", etude: "étude",
  etudiant: "étudiant", etudiants: "étudiants", education: "éducation", evaluation: "évaluation",
  resultat: "résultat", resultats: "résultats", preparer: "préparer", matiere: "matière", matieres: "matières",
  annee: "année", journee: "journée", mathematiques: "mathématiques", geographie: "géographie",
  litterature: "littérature", recreation: "récréation", memoire: "mémoire", meme: "même",
  systeme: "système", theme: "thème", poeme: "poème", premiere: "première", derniere: "dernière",
  voila: "voilà", fete: "fête", foret: "forêt", tete: "tête", eglise: "église",
  republique: "république", democratique: "démocratique", ete: "été", deuxieme: "deuxième",
  troisieme: "troisième", quatrieme: "quatrième", cinquieme: "cinquième", sixieme: "sixième",
  progres: "progrès", acces: "accès", succes: "succès",
};

export type Misspelling = { original: string; replacement: string; count: number };

const WORD = /\p{L}+/gu;

function matchCase(source: string, replacement: string): string {
  if (source.length > 1 && source === source.toUpperCase()) return replacement.toUpperCase();
  if (source[0] !== source[0].toLowerCase()) return replacement[0].toUpperCase() + replacement.slice(1);
  return replacement;
}

export function findMisspellings(text: string): Misspelling[] {
  const found = new Map<string, Misspelling>();
  for (const match of text.matchAll(WORD)) {
    const key = match[0].toLowerCase();
    const replacement = Object.hasOwn(COMMON_ERRORS, key) ? COMMON_ERRORS[key] : undefined;
    if (!replacement || replacement === key) continue;
    const entry = found.get(key);
    if (entry) entry.count += 1;
    else found.set(key, { original: key, replacement, count: 1 });
  }
  return [...found.values()];
}

/** Replaces every occurrence of one flagged word and keeps its capitalization. */
export function applyCorrection(text: string, original: string, replacement: string): string {
  return text.replace(WORD, (word) => (word.toLowerCase() === original ? matchCase(word, replacement) : word));
}

export function applyAll(text: string): string {
  return findMisspellings(text).reduce((current, item) => applyCorrection(current, item.original, item.replacement), text);
}
