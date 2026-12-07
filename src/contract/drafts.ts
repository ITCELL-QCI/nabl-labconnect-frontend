// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Auto-saved drafts: work a user has not submitted yet, kept so it comes back
 * when they return to the form (in any browser). One draft per user, kind and
 * scope; the scope is a lab site. The API stores `data` as it is: a half-filled
 * form cannot pass the full body schemas, so the web app checks it on restore.
 */
import { z } from 'zod';
import { idSchema, timestampSchema } from './common';
import { DRAFT_KINDS } from './enums';

export const draftKindSchema = z.enum(DRAFT_KINDS);

/** Largest `data` the API keeps, as serialised JSON. */
export const MAX_DRAFT_BYTES = 512 * 1024;
/** Drafts left alone this long are treated as gone and swept. */
export const DRAFT_TTL_DAYS = 30;

/** `/drafts/:kind/:scopeId`. `scopeId` is the lab site: the lab booked, or the lab's own site. */
export const draftParamsSchema = z.object({
  kind: draftKindSchema,
  scopeId: idSchema,
});
export type DraftParams = z.infer<typeof draftParamsSchema>;

const draftDataSchema = z
  .record(z.string(), z.unknown())
  .refine((data) => JSON.stringify(data).length <= MAX_DRAFT_BYTES, { message: 'The draft is too large' });

export const draftSchema = z.object({
  kind: draftKindSchema,
  scopeId: idSchema,
  data: z.record(z.string(), z.unknown()),
  updatedAt: timestampSchema,
});
export type Draft = z.infer<typeof draftSchema>;

/** `GET /drafts/:kind/:scopeId` response. `null` when there is none (or it is older than `DRAFT_TTL_DAYS`). */
export const draftResponseSchema = z.object({
  draft: draftSchema.nullable(),
});
export type DraftResponse = z.infer<typeof draftResponseSchema>;

/** `PUT /drafts/:kind/:scopeId`: replaces the draft. */
export const saveDraftBodySchema = z.object({
  data: draftDataSchema,
});
export type SaveDraftBody = z.infer<typeof saveDraftBodySchema>;
