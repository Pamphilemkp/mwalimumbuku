export const LEVELS = ["N1", "N2", "N3", "N4", "N5", "N6"] as const;
export type LevelCode = (typeof LEVELS)[number];

export const isLevel = (value: unknown): value is LevelCode => typeof value === "string" && (LEVELS as readonly string[]).includes(value);
export const levelIndex = (code: string): number => (LEVELS as readonly string[]).indexOf(code);

/** The levels a student works at: their own and the one below (revision). Higher levels are not shown by default. */
export function allowedLevels(level: string): string[] {
  const i = Math.max(0, levelIndex(level));
  return i === 0 ? [LEVELS[0]] : [LEVELS[i - 1], LEVELS[i]];
}
