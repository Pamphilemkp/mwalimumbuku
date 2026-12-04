import { MODULES, type SeedActivity, type SeedStory } from "./types.ts";
import { comprehension } from "./passages.ts";
import { sentences, sounds, syllables, twinLetters, wordImage } from "./reading.ts";
import { addition, compare, counting, problems, subtraction, tables } from "./math.ts";
import { STORIES } from "./stories.ts";

export { MODULES } from "./types.ts";
export type { SeedActivity, SeedStory } from "./types.ts";

export function allActivities(): SeedActivity[] {
  return [
    ...twinLetters(), ...syllables(), ...wordImage(), ...sounds(), ...sentences(), ...comprehension(),
    ...counting(), ...addition(), ...subtraction(), ...compare(), ...tables(), ...problems(),
  ];
}

export function allStories(): SeedStory[] {
  return STORIES;
}

export function catalogueSummary() {
  const activities = allActivities();
  return MODULES.map((module) => {
    const items = activities.filter((a) => a.module === module.slug);
    return {
      module,
      total: items.length,
      published: items.filter((a) => a.status === "published").length,
      byLevel: Object.fromEntries(["N1", "N2", "N3", "N4", "N5", "N6"].map((l) => [l, items.filter((a) => a.level === l).length]).filter(([, n]) => (n as number) > 0)),
      byKind: Object.fromEntries(["choice", "order", "number"].map((k) => [k, items.filter((a) => a.kind === k).length]).filter(([, n]) => (n as number) > 0)),
    };
  });
}
