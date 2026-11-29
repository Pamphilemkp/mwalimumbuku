/**
 * Copies values from loaded records into a form's state, but only for the fields the
 * form has, only when the value has the same type as the default, and never null.
 * A missing or null column therefore leaves the default in place instead of putting
 * `null` into a controlled input.
 */
export function mergeKnown<T extends Record<string, string | number>>(
  base: T,
  ...sources: Array<object | null | undefined>
): T {
  const out: Record<string, string | number> = { ...base };
  for (const source of sources) {
    if (!source) continue;
    const record = source as Record<string, unknown>;
    for (const key of Object.keys(base)) {
      const value = record[key];
      if (value === null || value === undefined) continue;
      if (typeof value === typeof base[key]) out[key] = value as string | number;
    }
  }
  return out as T;
}
