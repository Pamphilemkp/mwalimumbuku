import { rng, type SeedActivity } from "./types.ts";

type Passage = {
  slug: string;
  title: string;
  emoji: string;
  level: "N2" | "N3" | "N4" | "N5";
  text: string;
  questions: { q: string; options: [string, string, string]; answer: string; why: string }[];
};

// Original short texts written for this library (draft, awaiting educator review). They treat the same
// ten situations as the reference sheet; the reference wording itself was not available when they were written.
export const PASSAGES: Passage[] = [
  { slug: "kiese-au-marche", title: "Kiese va au marché", emoji: "🧺", level: "N2",
    text: "Ce matin, Kiese va au marché avec sa maman. Elles prennent un panier. Maman achète des tomates et du poisson. Kiese choisit trois mangues bien mûres. Ensuite, elles rentrent à la maison.",
    questions: [
      { q: "Avec qui Kiese va-t-elle au marché ?", options: ["Avec sa maman", "Avec son papa", "Avec sa maîtresse"], answer: "Avec sa maman", why: "Le texte dit : « Kiese va au marché avec sa maman »." },
      { q: "Que choisit Kiese ?", options: ["Du poisson", "Trois mangues", "Des tomates"], answer: "Trois mangues", why: "Le texte dit : « Kiese choisit trois mangues »." },
      { q: "Que font-elles à la fin ?", options: ["Elles rentrent à la maison", "Elles vont à l'école", "Elles jouent au ballon"], answer: "Elles rentrent à la maison", why: "La dernière phrase dit : « elles rentrent à la maison »." },
    ] },
  { slug: "mbala-sous-la-pluie", title: "Mbala sous la pluie", emoji: "🌧️", level: "N2",
    text: "À Kinshasa, il pleut fort ce matin. Mbala marche vers l'école avec son parapluie bleu. Les rues sont mouillées. Il saute par-dessus une grande flaque. Quand il arrive, ses chaussures sont pleines d'eau.",
    questions: [
      { q: "Quel temps fait-il ?", options: ["Il pleut", "Il fait chaud", "Il y a du vent"], answer: "Il pleut", why: "Le texte dit : « il pleut fort »." },
      { q: "De quelle couleur est le parapluie de Mbala ?", options: ["Rouge", "Bleu", "Jaune"], answer: "Bleu", why: "Le texte parle de « son parapluie bleu »." },
      { q: "Comment sont ses chaussures à l'arrivée ?", options: ["Elles sont neuves", "Elles sont pleines d'eau", "Elles sont perdues"], answer: "Elles sont pleines d'eau", why: "La dernière phrase le dit." },
    ] },
  { slug: "nema-et-bobo", title: "Néma et son chien Bobo", emoji: "🐶", level: "N2",
    text: "Néma a un petit chien qui s'appelle Bobo. Bobo est brun avec une tache blanche sur l'oreille. Chaque soir, Néma lui donne à manger. Bobo remue la queue et saute de joie. Puis il dort près de la porte.",
    questions: [
      { q: "Comment s'appelle le chien ?", options: ["Bobo", "Néma", "Bibi"], answer: "Bobo", why: "Le texte dit : « un petit chien qui s'appelle Bobo »." },
      { q: "Où est la tache blanche de Bobo ?", options: ["Sur la queue", "Sur l'oreille", "Sur le dos"], answer: "Sur l'oreille", why: "Le texte dit : « une tache blanche sur l'oreille »." },
      { q: "Quand Néma donne-t-elle à manger à Bobo ?", options: ["Le matin", "À midi", "Chaque soir"], answer: "Chaque soir", why: "Le texte dit : « Chaque soir »." },
    ] },
  { slug: "l-anniversaire-de-tshala", title: "L'anniversaire de Tshala", emoji: "🎂", level: "N3",
    text: "Aujourd'hui, Tshala a huit ans. Sa maman a préparé un grand gâteau au chocolat. Les amis de Tshala arrivent avec des cadeaux. Ils chantent « Joyeux anniversaire » et Tshala souffle les bougies. Ensuite, tout le monde partage le gâteau et danse dans la cour.",
    questions: [
      { q: "Quel âge Tshala a-t-elle aujourd'hui ?", options: ["Sept ans", "Huit ans", "Neuf ans"], answer: "Huit ans", why: "Le texte dit : « Tshala a huit ans »." },
      { q: "Que fait Tshala avec les bougies ?", options: ["Elle les souffle", "Elle les mange", "Elle les range"], answer: "Elle les souffle", why: "Le texte dit : « Tshala souffle les bougies »." },
      { q: "Où tout le monde danse-t-il ?", options: ["À l'école", "Au marché", "Dans la cour"], answer: "Dans la cour", why: "La dernière phrase dit : « danse dans la cour »." },
    ] },
  { slug: "les-haricots-de-l-ecole", title: "Les haricots de l'école", emoji: "🌱", level: "N3",
    text: "Le maître a donné des graines de haricots à la classe. Les élèves font des trous dans la terre du jardin de l'école. Ils mettent une graine dans chaque trou, puis ils les arrosent. Après une semaine, de petites feuilles vertes sortent de terre. Les enfants sont très fiers.",
    questions: [
      { q: "Que le maître donne-t-il aux élèves ?", options: ["Des graines de haricots", "Des mangues", "Des cahiers"], answer: "Des graines de haricots", why: "Le texte dit : « des graines de haricots »." },
      { q: "Que font les élèves après avoir mis les graines ?", options: ["Ils les mangent", "Ils les arrosent", "Ils les vendent"], answer: "Ils les arrosent", why: "Le texte dit : « puis ils les arrosent »." },
      { q: "Qu'est-ce qui sort de terre après une semaine ?", options: ["De petites feuilles vertes", "Des mangues", "Des cailloux"], answer: "De petites feuilles vertes", why: "Le texte dit : « de petites feuilles vertes sortent de terre »." },
    ] },
  { slug: "ilunga-et-son-grand-pere", title: "Ilunga voyage avec son grand-père", emoji: "🚌", level: "N3",
    text: "Pendant les vacances, Ilunga voyage avec son grand-père dans un bus jaune. Par la fenêtre, il regarde les collines et les champs de manioc. Le voyage dure trois heures. Quand ils arrivent au village, la tante d'Ilunga les attend avec un grand sourire.",
    questions: [
      { q: "Avec qui Ilunga voyage-t-il ?", options: ["Avec son grand-père", "Avec son oncle", "Avec son maître"], answer: "Avec son grand-père", why: "Le texte dit : « avec son grand-père »." },
      { q: "Combien de temps dure le voyage ?", options: ["Une heure", "Trois heures", "Dix heures"], answer: "Trois heures", why: "Le texte dit : « Le voyage dure trois heures »." },
      { q: "Qui les attend au village ?", options: ["Sa tante", "Son frère", "Sa maîtresse"], answer: "Sa tante", why: "Le texte dit : « la tante d'Ilunga les attend »." },
    ] },
  { slug: "malu-se-lave-les-mains", title: "Malu apprend à se laver les mains", emoji: "🧼", level: "N4",
    text: "À l'école, l'infirmière explique à Malu pourquoi il faut se laver les mains. Les microbes sont si petits qu'on ne peut pas les voir. Ils peuvent rendre malade. Il faut donc se laver les mains avec du savon avant de manger et après être allé aux toilettes. Depuis, Malu n'oublie jamais.",
    questions: [
      { q: "Pourquoi faut-il se laver les mains ?", options: ["Pour jouer plus longtemps", "Pour enlever les microbes", "Pour avoir chaud"], answer: "Pour enlever les microbes", why: "Les microbes peuvent rendre malade : le savon les enlève." },
      { q: "Quand faut-il se laver les mains ?", options: ["Seulement le dimanche", "Avant de manger", "Jamais"], answer: "Avant de manger", why: "Le texte dit : « avant de manger et après être allé aux toilettes »." },
      { q: "Peut-on voir les microbes ?", options: ["Oui, très facilement", "Non, ils sont trop petits", "Oui, ils sont rouges"], answer: "Non, ils sont trop petits", why: "Le texte dit : « si petits qu'on ne peut pas les voir »." },
    ] },
  { slug: "la-tortue-et-le-lievre", title: "La tortue et le lièvre", emoji: "🐢", level: "N4",
    text: "Un jour, le lièvre se moque de la tortue : « Tu es trop lente ! » La tortue répond : « Faisons une course. » Le lièvre part très vite, puis il s'endort sous un arbre. La tortue, elle, marche sans s'arrêter. Quand le lièvre se réveille, la tortue passe déjà la ligne d'arrivée. Elle a gagné.",
    questions: [
      { q: "Pourquoi le lièvre se moque-t-il de la tortue ?", options: ["Elle est trop lente", "Elle est trop grande", "Elle a peur"], answer: "Elle est trop lente", why: "Le lièvre dit : « Tu es trop lente ! »." },
      { q: "Que fait le lièvre pendant la course ?", options: ["Il mange une mangue", "Il s'endort sous un arbre", "Il rentre chez lui"], answer: "Il s'endort sous un arbre", why: "Le texte dit : « il s'endort sous un arbre »." },
      { q: "Qui gagne la course ?", options: ["Le lièvre", "La tortue", "Personne"], answer: "La tortue", why: "La tortue marche sans s'arrêter et passe la ligne d'arrivée la première." },
    ] },
  { slug: "la-panne-d-electricite", title: "Une soirée sans électricité", emoji: "🕯️", level: "N4",
    text: "Ce soir, il n'y a plus d'électricité dans le quartier. Maman allume une bougie sur la table. Toute la famille s'assoit autour. Grand-mère raconte l'histoire de son village, quand elle était petite. Les enfants écoutent sans bouger. Quand la lumière revient, ils sont presque tristes : la soirée était si belle.",
    questions: [
      { q: "Que se passe-t-il dans le quartier ?", options: ["Il n'y a plus d'électricité", "Il y a une fête", "Il pleut très fort"], answer: "Il n'y a plus d'électricité", why: "Le texte dit : « il n'y a plus d'électricité »." },
      { q: "Qui raconte une histoire ?", options: ["Maman", "Grand-mère", "Papa"], answer: "Grand-mère", why: "Le texte dit : « Grand-mère raconte l'histoire de son village »." },
      { q: "Pourquoi les enfants sont-ils presque tristes à la fin ?", options: ["Ils ont peur du noir", "La soirée était si belle", "Ils ont faim"], answer: "La soirée était si belle", why: "La dernière phrase donne la raison : « la soirée était si belle »." },
    ] },
  { slug: "fiston-rend-l-argent", title: "Fiston rend l'argent", emoji: "💰", level: "N5",
    text: "En allant à l'école, Fiston trouve un billet par terre devant la boutique de Mama Bijou. Il pourrait acheter des bonbons, mais il pense : « Ce billet n'est pas à moi. » Il entre dans la boutique et le rend à Mama Bijou, qui le cherchait partout. Elle le remercie et lui offre un petit cadeau. Fiston est heureux d'avoir fait ce qui est juste.",
    questions: [
      { q: "Où Fiston trouve-t-il le billet ?", options: ["Dans son cartable", "Devant la boutique de Mama Bijou", "À l'école"], answer: "Devant la boutique de Mama Bijou", why: "Le texte dit : « devant la boutique de Mama Bijou »." },
      { q: "Que fait Fiston du billet ?", options: ["Il achète des bonbons", "Il le rend à Mama Bijou", "Il le cache"], answer: "Il le rend à Mama Bijou", why: "Il se dit que le billet n'est pas à lui et il le rend." },
      { q: "Pourquoi Fiston est-il heureux ?", options: ["Il a fait ce qui est juste", "Il a gagné une course", "Il a reçu beaucoup d'argent"], answer: "Il a fait ce qui est juste", why: "La dernière phrase le dit." },
    ] },
];

export function comprehension(): SeedActivity[] {
  const r = rng(606);
  return PASSAGES.flatMap((passage) =>
    passage.questions.map((question, index) => ({
      key: `reading-comprehension:${passage.slug}:${index + 1}`,
      module: "reading-comprehension",
      kind: "choice" as const,
      level: passage.level,
      difficulty: (index === 2 ? 2 : 1) as 1 | 2 | 3,
      topic: passage.title,
      objective: "Comprendre un court texte",
      instructions: "Lis le texte, puis réponds à la question.",
      prompt: question.q,
      media: passage.emoji,
      payload: { options: r.shuffle([...question.options]), passage: passage.text, passageTitle: passage.title },
      answer: question.answer,
      explanation: question.why,
      seconds: 60,
      origin: "authored" as const,
      status: "in_review" as const,
    })),
  );
}
