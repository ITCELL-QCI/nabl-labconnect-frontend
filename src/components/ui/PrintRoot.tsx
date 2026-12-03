'use client';

import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useIsClient } from './useOverlay';

/**
 * What the browser prints while this is mounted, and nothing else (see the print rules in
 * globals.css). Rendered straight into <body> and hidden on screen, so a dialog can show a preview
 * and print the full content without its scrolling body cutting it off. Mount one at a time.
 */
export function PrintRoot({ children }: { children: ReactNode }) {
  const isClient = useIsClient();
  if (!isClient) return null;
  return createPortal(<div className="print-root">{children}</div>, document.body);
}

/** Opens the browser's print dialog; says so when printing is not available. */
export function printPage(onUnavailable?: () => void) {
  try {
    window.print();
  } catch {
    onUnavailable?.();
  }
}
