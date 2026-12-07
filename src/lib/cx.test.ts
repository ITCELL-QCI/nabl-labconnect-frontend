import { describe, expect, it } from 'vitest';
import { withOverrides } from './cx';

describe('withOverrides', () => {
  const defaults = 'w-full min-w-0 h-10 px-[11px] rounded-lg';

  it('keeps every default when the caller sets no size', () => {
    expect(withOverrides(defaults, 'uppercase')).toBe(`${defaults} uppercase`);
    expect(withOverrides(defaults)).toBe(defaults);
  });

  it('drops the default width, height and padding the caller replaces', () => {
    expect(withOverrides(defaults, 'h-9 w-[118px] flex-none px-2')).toBe('min-w-0 rounded-lg h-9 w-[118px] flex-none px-2');
  });

  it('keeps defaults of other properties that share a letter', () => {
    expect(withOverrides(defaults, 'max-w-[280px]')).toBe(`${defaults} max-w-[280px]`);
  });
});
