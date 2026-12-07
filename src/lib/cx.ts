export type ClassValue = string | false | null | undefined;

/** Joins class names, skipping falsy values. */
export function cx(...parts: ClassValue[]): string {
  return parts.filter(Boolean).join(' ');
}

/** Utility prefixes a caller may override on a shared control: width, height, horizontal padding. */
const OVERRIDABLE = [/^w-/, /^h-/, /^px-/];

/**
 * `cx(defaults, className)`, except that a default width, height or horizontal padding is dropped
 * when `className` sets its own. Both would otherwise reach the element, and Tailwind's CSS order,
 * not the order of the classes, would pick the winner.
 */
export function withOverrides(defaults: string, className?: string): string {
  const given = className?.split(/\s+/).filter(Boolean) ?? [];
  const kept = defaults
    .split(/\s+/)
    .filter((name) => !OVERRIDABLE.some((group) => group.test(name) && given.some((own) => group.test(own))));
  return cx(kept.join(' '), className);
}
