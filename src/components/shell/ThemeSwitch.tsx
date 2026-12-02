'use client';

import { IconButton, SegmentedControl, type IconName } from '@/components/ui';
import { THEMES, useTheme, type Theme } from '@/lib/theme';

const LABEL: Record<Theme, string> = { auto: 'Auto', light: 'Light', dark: 'Dark' };
const ICON: Record<Theme, IconName> = { auto: 'auto', light: 'sun', dark: 'moon' };

/** Top bar button: each press moves to the next of auto, light, dark. */
export function ThemeSwitch({ onBrand }: { onBrand?: boolean }) {
  const [theme, setTheme] = useTheme();
  const next = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  return (
    <IconButton
      icon={ICON[theme]}
      onBrand={onBrand}
      label={`Appearance: ${LABEL[theme]}. Switch to ${LABEL[next]}`}
      onClick={() => setTheme(next)}
    />
  );
}

/** The prototype's three-way Appearance control. */
export function ThemeSegment({ className }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  return (
    <SegmentedControl
      aria-label="Appearance"
      name="theme"
      className={className}
      value={theme}
      onChange={setTheme}
      options={THEMES.map((value) => ({ value, label: LABEL[value] }))}
    />
  );
}
