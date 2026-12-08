'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Draft, DraftKind } from '@/contract';
import { callApi } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';

/** Quiet time after the last change before a draft is saved. */
export const DRAFT_SAVE_DELAY_MS = 1000;

export const draftKeys = {
  one: (kind: DraftKind, scopeId: string) => ['draft', kind, scopeId] as const,
};

/** The caller's saved draft of a form, or null. Read once per visit: the form keeps it current from then on. */
export function useDraft(kind: DraftKind, scopeId: string) {
  return useQuery({
    queryKey: draftKeys.one(kind, scopeId),
    queryFn: async ({ signal }) => (await callApi('draftGet', { params: { kind, scopeId } }, { signal })).draft,
    staleTime: Infinity,
    retry: 1,
  });
}

/** Throws the draft away. */
export function useDiscardDraft(kind: DraftKind, scopeId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => callApi('draftDelete', { params: { kind, scopeId } }),
    onSuccess: () => queryClient.setQueryData(draftKeys.one(kind, scopeId), null),
  });
}

/** Forgets the cached draft once its form went through (the API has already deleted it). */
export function useForgetDraft(kind: DraftKind, scopeId: string) {
  const queryClient = useQueryClient();
  return useCallback(() => queryClient.setQueryData(draftKeys.one(kind, scopeId), null), [queryClient, kind, scopeId]);
}

export type DraftSaveStatus = 'idle' | 'saving' | 'saved' | 'error';

/** Largest request body the browser sends with `keepalive` is 64 KB; the rest of the request needs room too. */
const KEEPALIVE_MAX_BYTES = 60 * 1024;

/** True when a draft is small enough to send with `keepalive`, so it still arrives after the tab closes. */
export const fitsKeepalive = (serialized: string) => new TextEncoder().encode(serialized).length <= KEEPALIVE_MAX_BYTES;

/**
 * Saves `data` as the draft a second after it stops changing, and at once when the tab is hidden
 * or closed. Nothing is sent while `enabled` is false, or while `data` equals what is saved: at first
 * the form as it opened, later the last save or what `rebase` was given.
 */
export function useAutoSave({
  kind,
  scopeId,
  data,
  enabled,
}: {
  kind: DraftKind;
  scopeId: string;
  data: Record<string, unknown>;
  enabled: boolean;
}): { status: DraftSaveStatus; savedAt: string | null; rebase: (data: Record<string, unknown>) => void } {
  const queryClient = useQueryClient();
  const serialized = JSON.stringify(data);
  const debounced = useDebouncedValue(serialized, DRAFT_SAVE_DELAY_MS);
  // What the API holds: nothing is sent until the form differs from it.
  const saved = useRef(serialized);
  const latest = useRef({ serialized, enabled });
  useEffect(() => {
    latest.current = { serialized, enabled };
  }, [serialized, enabled]);
  const [status, setStatus] = useState<DraftSaveStatus>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const save = useCallback(
    (body: string, keepalive = false) => {
      saved.current = body;
      return callApi(
        'draftSave',
        { params: { kind, scopeId }, body: { data: JSON.parse(body) as Record<string, unknown> } },
        { keepalive },
      );
    },
    [kind, scopeId],
  );

  useEffect(() => {
    if (!enabled || debounced === saved.current) return;
    setStatus('saving');
    save(debounced).then(
      (draft: Draft) => {
        queryClient.setQueryData(draftKeys.one(kind, scopeId), draft);
        setSavedAt(draft.updatedAt);
        setStatus('saved');
      },
      () => {
        // Try again with the next change.
        saved.current = '';
        setStatus('error');
      },
    );
  }, [debounced, enabled, save, queryClient, kind, scopeId]);

  // Leaving or hiding the tab: send what the debounce has not sent yet, and let it finish on its own.
  useEffect(() => {
    const flush = () => {
      const { serialized: now, enabled: on } = latest.current;
      // Browsers refuse a keepalive request over 64 KB. A bigger draft goes as a plain request:
      // it finishes when the tab is only hidden, and may be cut off when it closes.
      if (on && now !== saved.current) void save(now, fitsKeepalive(now)).catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [save]);

  /** After the form is reset (draft discarded, form saved for real): treat `data` as saved, so it is not sent. */
  const rebase = useCallback((next: Record<string, unknown>) => {
    saved.current = JSON.stringify(next);
    setStatus('idle');
  }, []);

  return { status, savedAt, rebase };
}
