// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * In-app notifications of the logged-in user. Email, SMS and WhatsApp copies are
 * sent by the outbox worker and do not appear here.
 */
import { z } from 'zod';
import {
  bookingCodeSchema,
  idSchema,
  notificationChannelSchema,
  pageQuerySchema,
  paginated,
  queryBooleanSchema,
  timestampSchema,
} from './common';

export const notificationSchema = z.object({
  id: idSchema,
  text: z.string(),
  channel: notificationChannelSchema,
  /** The booking to open when the notification is clicked; `null` when it is not about one. */
  bookingId: idSchema.nullable(),
  bookingCode: bookingCodeSchema.nullable(),
  readAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
});
export type Notification = z.infer<typeof notificationSchema>;

/** `GET /notifications` query. Newest first. */
export const listNotificationsQuerySchema = pageQuerySchema.extend({
  unreadOnly: queryBooleanSchema.optional(),
});
export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;

/** `GET /notifications` response: the list envelope plus the badge count. */
export const notificationListSchema = paginated(notificationSchema).extend({
  unreadCount: z.int().min(0),
});
export type NotificationList = z.infer<typeof notificationListSchema>;

/** `POST /notifications/read`: marks the given notifications read, or all of the user's when `ids` is left out. */
export const markNotificationsReadBodySchema = z.object({
  ids: z.array(idSchema).min(1).max(200).optional(),
});
export type MarkNotificationsReadBody = z.infer<typeof markNotificationsReadBodySchema>;

export const markNotificationsReadResponseSchema = z.object({
  unreadCount: z.int().min(0),
});
export type MarkNotificationsReadResponse = z.infer<typeof markNotificationsReadResponseSchema>;
