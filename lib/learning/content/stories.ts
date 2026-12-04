import type { SeedStory } from "./types.ts";

// Original illustrated stories written for this library as draft content, awaiting educator review.
// They are NOT the stories of the reference sheet (that file was not available); `scripts/import-reading-source.mts`
// imports those when the file is provided. Reading levels: 1 = very short sentences, 2 = short paragraphs.
const s = (slug: string, title: string, summary: string, cover: string, readingLevel: 1 | 2, level: string, pages: [string, string][]): SeedStory => ({
  slug, title, summary, cover, readingLevel, level, origin: "authored", status: "in_review",
  pages: pages.map(([body, illustration]) => ({ body, illustration })),
});

export const STORIES: SeedStory[] = [
  s("le-ballon-de-kiese", "Le ballon de Kiese", "Kiese perd son ballon, puis le retrouve.", "⚽", 1, "N1", [
    ["Kiese a un ballon rouge.", "⚽"], ["Il joue dans la cour.", "🏃"], ["Le ballon roule. Il roule vers la rue.", "💨"], ["Papa le voit. Il court vite.", "👨"], ["Papa rend le ballon. Merci, Papa !", "😀"],
  ]),
  s("bobo-le-petit-chien", "Bobo le petit chien", "Un petit chien cherche son os.", "🐶", 1, "N1", [
    ["Bobo est un petit chien.", "🐶"], ["Il a faim. Il cherche son os.", "🦴"], ["Sous la table, rien. Dans la cour, rien.", "🔍"], ["Néma rit. L'os est dans le panier !", "🧺"], ["Bobo mange. Il est content.", "😋"],
  ]),
  s("la-pluie", "La pluie", "Mbala et sa petite sœur sous la pluie.", "🌧️", 1, "N1", [
    ["Il pleut. Plic, ploc, plic !", "🌧️"], ["Mbala prend son parapluie.", "☂️"], ["Sa sœur saute dans l'eau.", "💦"], ["Ils rentrent à la maison.", "🏠"], ["Maman les attend avec du thé chaud.", "☕"],
  ]),
  s("la-mangue-doree", "La mangue dorée", "Une mangue très haute dans un arbre.", "🥭", 1, "N1", [
    ["Dans la cour, il y a un grand arbre.", "🌳"], ["Une mangue brille tout en haut.", "🥭"], ["Tshala saute, mais elle est trop petite.", "🤸"], ["Son frère l'aide. Il prend la mangue.", "🧑‍🤝‍🧑"], ["Ils partagent la mangue. Miam !", "😋"],
  ]),
  s("mama-bijou-au-marche", "Mama Bijou au marché", "Une marchande et ses premiers clients de la journée.", "🧺", 2, "N2", [
    ["Mama Bijou se lève avant le soleil. Elle prépare ses paniers de légumes et de fruits.", "🌅"],
    ["Au marché, elle installe sa table. Elle met les tomates à gauche et les mangues à droite.", "🍅"],
    ["Le premier client est un vieux monsieur. Il achète trois bananes pour son petit-fils.", "🍌"],
    ["Ensuite viennent deux élèves. Ils veulent des arachides pour le chemin de l'école.", "🥜"],
    ["À midi, la table est presque vide. Mama Bijou compte ses billets avec un grand sourire.", "💵"],
    ["Le soir, elle rentre fatiguée mais heureuse. Demain, elle recommencera.", "🌙"],
  ]),
  s("le-fleuve-et-la-pirogue", "Le fleuve et la pirogue", "Un voyage en pirogue sur le fleuve Congo.", "🛶", 2, "N2", [
    ["Le fleuve Congo est très large. Le matin, une brume légère flotte sur l'eau.", "🌫️"],
    ["Ilunga monte dans la pirogue de son oncle. Il tient la corde très fort.", "🛶"],
    ["L'oncle rame doucement. Des oiseaux blancs volent au-dessus de l'eau.", "🕊️"],
    ["Au milieu du fleuve, un grand poisson saute et éclabousse Ilunga. Tout le monde rit.", "🐟"],
    ["Ils arrivent sur l'autre rive avant la chaleur. Le village les accueille avec de la musique.", "🥁"],
  ]),
  s("la-rentree-des-classes", "La rentrée des classes", "Le premier jour d'école de Néma.", "🎒", 2, "N2", [
    ["Aujourd'hui, c'est la rentrée. Néma met son uniforme neuf et prend son cartable.", "🎒"],
    ["Devant l'école, elle voit ses amis. Tous parlent de leurs vacances.", "👧"],
    ["La maîtresse écrit son nom au tableau et dit : « Bienvenue dans la nouvelle classe ! »", "👩‍🏫"],
    ["Néma s'assoit près de la fenêtre. Elle ouvre son cahier et écrit sa première phrase.", "✏️"],
    ["À la sortie, elle raconte tout à sa maman. Elle a hâte d'être à demain.", "😀"],
  ]),
  s("la-bonne-recolte", "La bonne récolte", "Une famille récolte le manioc ensemble.", "🌿", 2, "N2", [
    ["Dans le champ de manioc, toute la famille est au travail. Le soleil est déjà haut.", "☀️"],
    ["Papa arrache les plantes. Maman coupe les racines. Les enfants les mettent dans des sacs.", "🌿"],
    ["Fiston porte un sac presque aussi gros que lui. Il avance en riant.", "🎒"],
    ["Quand le travail est fini, ils s'assoient à l'ombre et mangent des mangues.", "🥭"],
    ["Ce soir, il y aura du fufu pour tout le monde. La récolte est bonne !", "🍽️"],
  ]),
];
