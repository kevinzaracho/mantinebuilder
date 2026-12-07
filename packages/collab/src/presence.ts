/**
 * Each colour keeps at least 3:1 WCAG contrast against white (#ffffff) and against a dark
 * canvas (#1e1e1e). presence.test.ts checks this.
 */
export const USER_COLORS: readonly string[] = [
  "#E03131",
  "#E8590C",
  "#D9480F",
  "#2F9E44",
  "#0CA678",
  "#1C7ED6",
  "#4263EB",
  "#7950F2",
  "#AE3EC9",
  "#D6336C",
  "#0C8599",
  "#5C940D",
];

/** 32-bit FNV-1a over UTF-16 code units. Deterministic across runtimes. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Same user id, same colour, on every client and on the server. */
export function colorForUser(userId: string): string {
  const color = USER_COLORS[fnv1a(userId) % USER_COLORS.length];
  return color ?? "#E03131";
}

export interface ThrottledFunction<A extends unknown[]> {
  (...args: A): void;
  /** Drops a pending trailing call. */
  cancel(): void;
  /** Runs a pending trailing call now. */
  flush(): void;
}

/**
 * Leading-edge throttle. The first call runs at once. Calls during the cooldown keep only the
 * latest arguments, and that call runs when the cooldown ends.
 */
export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  ms: number,
): ThrottledFunction<A> {
  let lastRun: number | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pendingArgs: A | null = null;

  const runNow = (args: A): void => {
    lastRun = Date.now();
    pendingArgs = null;
    fn(...args);
  };

  const schedule = (): void => {
    if (timer !== null) return;
    const wait = lastRun === null ? 0 : Math.max(0, lastRun + ms - Date.now());
    timer = setTimeout(() => {
      timer = null;
      if (pendingArgs !== null) runNow(pendingArgs);
    }, wait);
  };

  const throttled = ((...args: A): void => {
    const now = Date.now();
    if (timer === null && (lastRun === null || now - lastRun >= ms)) {
      runNow(args);
      return;
    }
    pendingArgs = args;
    schedule();
  }) as ThrottledFunction<A>;

  throttled.cancel = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    pendingArgs = null;
  };
  throttled.flush = (): void => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    if (pendingArgs !== null) runNow(pendingArgs);
  };
  return throttled;
}

/**
 * Up to two initials. "Ada Lovelace" gives "AL", "kevin" gives "K", and "" gives "?". Works on
 * code points, so emoji and accented letters are kept whole.
 */
export function initials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/u)
    .filter((word) => word.length > 0);
  const first = words[0];
  if (first === undefined) return "?";
  const last = words.length > 1 ? words[words.length - 1] : undefined;
  const firstLetter = Array.from(first)[0] ?? "?";
  const lastLetter = last === undefined ? "" : (Array.from(last)[0] ?? "");
  return `${firstLetter}${lastLetter}`.toLocaleUpperCase();
}
