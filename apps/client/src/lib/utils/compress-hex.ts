/**
 * Compresses a HEX/HEXA color to its shortest form.
 * Examples:
 *  "#ffffffff"  -> "#fff"
 *  "#ff0000ff"  -> "#f00"
 *  "#112233"    -> "#123"
 *  "#1234"      -> "#123"   (alpha = f → opaque, removed)
 *  "#ff000080"  -> "#ff000080" (alpha ≠ ff, kept as-is)
 */
export function compressHex(input: string): string {
  const hex = input.trim().toLowerCase();

  if (!hex.startsWith("#")) return input;

  const raw = hex.slice(1);

  // Valid formats: 3, 4, 6, 8 digits
  if (![3, 4, 6, 8].includes(raw.length)) return hex;

  // Helper to split #rrggbb[aa] → ["rr","gg","bb","aa?"]
  const toPairs = (str: string) => (str.length % 2 === 0 ? str.match(/../g)! : str.split(""));

  const pairs = toPairs(raw);

  switch (raw.length) {
    case 3: // #rgb
      return hex; // Already shortest form

    case 4: {
      // #rgba
      const [r, g, b, a] = pairs;
      if (a === "f") return `#${r}${g}${b}`; // Opaque alpha → #rgb
      return hex;
    }

    case 6: {
      // #rrggbb
      const short = pairs.every((p) => p[0] === p[1]);
      return short ? `#${pairs.map((p) => p[0]).join("")}` : hex;
    }

    case 8: {
      // #rrggbbaa
      const [r, g, b, a] = pairs;

      // Fully opaque → recheck without alpha
      if (a === "ff") return compressHex(`#${r}${g}${b}`);

      // Alpha present: try #rgba format
      const short = pairs.every((p) => p[0] === p[1]);
      return short ? `#${pairs.map((p) => p[0]).join("")}` : hex;
    }

    default:
      return hex; // Never reached, but just in case
  }
}
