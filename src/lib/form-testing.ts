/** Helpers for unit tests of form resolvers. Not used by the app. */
import type { FieldValues, Resolver } from 'react-hook-form';

/** Runs a resolver the way React Hook Form does on submit. */
export async function resolve<V extends FieldValues, B>(resolver: Resolver<V, unknown, B>, values: V) {
  const result = await resolver(values, undefined, { fields: {}, shouldUseNativeValidation: false } as never);
  return result as { values: B | Record<string, never>; errors: Record<string, unknown> };
}

/** The message at a dot-joined path of a resolver's errors (`site.pincode`, `cells.3.endTime`), if any. */
export function messageAt(errors: unknown, path: string): string | undefined {
  const node = path.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], errors);
  return (node as { message?: string } | undefined)?.message;
}
