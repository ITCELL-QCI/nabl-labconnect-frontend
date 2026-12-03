// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Buyer profile: the sites a buyer organisation sends samples from.
 * All three endpoints are scoped to the caller's organisation.
 */
import { z } from 'zod';
import { siteInputSchema } from './auth';
import { idSchema, pageQuerySchema, paginated, timestampSchema } from './common';

export const buyerSiteSchema = z.object({
  id: idSchema,
  label: z.string(),
  address: z.string(),
  city: z.string(),
  pincode: z.string(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  isDefault: z.boolean(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type BuyerSite = z.infer<typeof buyerSiteSchema>;

/** `GET /buyer/sites` query. */
export const listBuyerSitesQuerySchema = pageQuerySchema;
export type ListBuyerSitesQuery = z.infer<typeof listBuyerSitesQuerySchema>;

/** `GET /buyer/sites` response. The default site comes first. */
export const buyerSiteListSchema = paginated(buyerSiteSchema);
export type BuyerSiteList = z.infer<typeof buyerSiteListSchema>;

/** `POST /buyer/sites`. With `isDefault: true` the new site replaces the current default. */
export const createBuyerSiteBodySchema = siteInputSchema.extend({
  isDefault: z.boolean().default(false),
});
export type CreateBuyerSiteBody = z.infer<typeof createBuyerSiteBodySchema>;

/**
 * `PATCH /buyer/sites/:id`. Any subset of the fields. `isDefault` may only be set
 * to `true` (it moves the default here); to change the default, set it on another site.
 */
export const updateBuyerSiteBodySchema = siteInputSchema
  .partial()
  .extend({ isDefault: z.literal(true).optional() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Send at least one field' });
export type UpdateBuyerSiteBody = z.infer<typeof updateBuyerSiteBodySchema>;
