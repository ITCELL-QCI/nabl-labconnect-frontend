'use client';

import { useEffect, useId, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { Input } from './Field';

export interface ComboboxProps<T> extends Omit<ComponentProps<'input'>, 'value' | 'onChange' | 'onSelect' | 'role'> {
  /** The text in the box. */
  value: string;
  onValueChange: (value: string) => void;
  /** Suggestions for the current text; the caller looks them up. */
  options: readonly T[];
  /** A key unique within `options`. */
  optionKey: (option: T) => string;
  /** One row of the list. */
  renderOption: (option: T) => ReactNode;
  onOptionSelect: (option: T) => void;
  /** Accessible name of the list. */
  listLabel: string;
}

/**
 * A text box with a list of suggestions, after the WAI-ARIA 1.2 combobox pattern: `role="combobox"`
 * on the input, the highlighted row named by `aria-activedescendant`, ArrowDown and ArrowUp to move,
 * Enter to choose, Escape to close. Enter with no highlighted row is left alone, so the surrounding
 * form submits as usual. Use inside <Field>, like Input.
 */
export function Combobox<T>({
  value,
  onValueChange,
  options,
  optionKey,
  renderOption,
  onOptionSelect,
  listLabel,
  className,
  onKeyDown,
  onFocus,
  onBlur,
  ...inputProps
}: ComboboxProps<T>) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const showList = open && options.length > 0;
  const activeIndex = showList && active < options.length ? active : -1;
  const rowId = (index: number) => `${listId}-${index}`;

  // Keep the highlighted row in view while moving with the keyboard.
  useEffect(() => {
    if (activeIndex >= 0) document.getElementById(`${listId}-${activeIndex}`)?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, listId]);

  const choose = (option: T) => {
    setOpen(false);
    setActive(-1);
    onOptionSelect(option);
  };

  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (options.length === 0) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setOpen(true);
      setActive((current) => (current < 0 && step < 0 ? options.length - 1 : (current + step + options.length) % options.length));
    } else if (event.key === 'Enter') {
      if (activeIndex >= 0) {
        event.preventDefault();
        choose(options[activeIndex]!);
      } else {
        setOpen(false);
      }
    } else if (event.key === 'Escape' && showList) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <div className="relative min-w-0">
      <Input
        {...inputProps}
        className={className}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? rowId(activeIndex) : undefined}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
          // New text, new list: nothing highlighted until the arrow keys say so.
          setActive(-1);
          setOpen(true);
        }}
        onKeyDown={keyDown}
        onFocus={(event) => {
          onFocus?.(event);
          setOpen(true);
        }}
        onBlur={(event) => {
          onBlur?.(event);
          setOpen(false);
          setActive(-1);
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={listLabel}
        hidden={!showList}
        className="absolute inset-x-0 top-[calc(100%+4px)] z-40 max-h-80 overflow-y-auto rounded-lg border border-line bg-surface py-1 shadow-[0_6px_24px_rgba(0,0,0,.18)]"
      >
        {options.map((option, index) => (
          <li
            key={optionKey(option)}
            id={rowId(index)}
            role="option"
            aria-selected={index === activeIndex}
            // mousedown, not click: it comes before the input's blur closes the list.
            onMouseDown={(event) => {
              event.preventDefault();
              choose(option);
            }}
            onMouseMove={() => setActive(index)}
            className={cx('cursor-pointer px-3 py-2 text-[13px] text-ink', index === activeIndex && 'bg-accent-soft')}
          >
            {renderOption(option)}
          </li>
        ))}
      </ul>
    </div>
  );
}
