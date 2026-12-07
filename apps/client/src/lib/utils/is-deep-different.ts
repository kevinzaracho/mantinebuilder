export function isDeepDifferent(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return false;

  if (typeof a !== typeof b) return true;

  if (typeof a !== "object" || a === null || b === null) return a !== b;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return true;
    return a.some((val, i) => isDeepDifferent(val, b[i]));
  }

  if (Array.isArray(a) !== Array.isArray(b)) return true;

  const aObj = a as Record<string, unknown>;
  const bObj = b as Record<string, unknown>;
  const aKeys = Object.keys(aObj);
  const bKeys = Object.keys(bObj);
  if (aKeys.length !== bKeys.length) return true;

  return aKeys.some((key) => isDeepDifferent(aObj[key], bObj[key]));
}
