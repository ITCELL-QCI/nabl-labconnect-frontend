/**
 * Rates are stored as basis points (1800 = 18%) and typed by people as percentages ("18", "2.5").
 * These two functions convert between the two without floating-point arithmetic.
 */

/** Basis points as the text of a percentage input: 1800 -> "18", 250 -> "2.5", 1 -> "0.01". */
export function bpsToPercent(bps: number): string {
  if (!Number.isSafeInteger(bps) || bps < 0) throw new TypeError(`bpsToPercent expects whole basis points, got ${bps}`);
  const whole = Math.trunc(bps / 100);
  const rest = bps % 100;
  if (rest === 0) return String(whole);
  return `${whole}.${String(rest).padStart(2, '0').replace(/0$/, '')}`;
}

/**
 * A percentage typed into an input as basis points: "18" -> 1800, "2.5" -> 250, "0.01" -> 1.
 * A trailing "%" and spaces are ignored. Empty input, a negative number, more than two decimals or
 * anything that is not a number gives NaN, which the contract schema then refuses.
 */
export function percentToBps(text: string | null | undefined): number {
  const clean = (text ?? '').replace(/[\s%]/g, '');
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(clean);
  if (!match) return Number.NaN;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}
