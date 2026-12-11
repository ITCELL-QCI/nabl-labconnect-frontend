// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * NABL 120 product classification (testing field): discipline → product group → product.
 * Reference data loaded by a migration; every lab's tests are filed under one of its products.
 */
import { z } from 'zod';

/** The edition the platform's list was taken from. */
export const NABL_120_SOURCE = 'NABL 120, Issue 01, Amendment 06 (22-Dec-2025), testing field';

/** Most products `GET /nabl/products` returns for a text search. */
export const NABL_PRODUCT_SEARCH_LIMIT = 50;

/** A NABL 120 product with its group and discipline. */
export const nablProductSchema = z.object({
  id: z.int().positive(),
  name: z.string(),
  /** Qualifying text NABL 120 gives with the product, e.g. what it includes or excludes. */
  note: z.string().nullable(),
  /** e.g. `1.8.2`. */
  groupCode: z.string(),
  groupName: z.string(),
  /** e.g. `1.8`. */
  disciplineCode: z.string(),
  disciplineName: z.string(),
});
export type NablProduct = z.infer<typeof nablProductSchema>;

export const nablGroupSchema = z.object({
  code: z.string(),
  name: z.string(),
  note: z.string().nullable(),
  productCount: z.int().min(0),
});
export type NablGroup = z.infer<typeof nablGroupSchema>;

/** `GET /nabl/groups` response: every discipline with its product groups, in NABL 120 order. */
export const nablGroupsResponseSchema = z.object({
  source: z.string(),
  disciplines: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      groups: z.array(nablGroupSchema),
    }),
  ),
});
export type NablGroupsResponse = z.infer<typeof nablGroupsResponseSchema>;

/**
 * `GET /nabl/products` query: the products of one group (all of them, in NABL 120 order), or a
 * text search over product names (best match first, at most `NABL_PRODUCT_SEARCH_LIMIT`), or both.
 */
export const nablProductsQuerySchema = z
  .object({
    groupCode: z.string().trim().min(1).max(20).optional(),
    q: z.string().trim().min(2).max(200).optional(),
  })
  .refine((v) => v.groupCode !== undefined || v.q !== undefined, { message: 'Send groupCode or q' });
export type NablProductsQuery = z.infer<typeof nablProductsQuerySchema>;

/** Not a paged list: a group has at most a few dozen products, and a search returns at most `NABL_PRODUCT_SEARCH_LIMIT`. */
export const nablProductListSchema = z.object({ products: z.array(nablProductSchema) });
export type NablProductList = z.infer<typeof nablProductListSchema>;
