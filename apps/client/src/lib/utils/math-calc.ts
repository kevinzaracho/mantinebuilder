/**
 * Extracts the numeric value (in rem) from a calc() string or returns the number directly.
 * Supports formats: "calc(0.5rem * var(--mantine-scale))", "0.5rem", or plain number
 */
export function extractNumberFromCalc(input: string | number): number {
  if (typeof input === "number") return input;
  const match = input.match(/calc\(\s*([0-9.]+)rem/i);
  if (!match) {
    const plainMatch = input.match(/([0-9.]+)rem/i);
    if (plainMatch) return parseFloat(plainMatch[1]);
    return 0;
  }
  return parseFloat(match[1]);
}

/**
 * Generates a calc() string for Mantine scale from a rem value.
 */
export function generateCalcString(value: number): string {
  return `calc(${value}rem * var(--mantine-scale))`;
}
