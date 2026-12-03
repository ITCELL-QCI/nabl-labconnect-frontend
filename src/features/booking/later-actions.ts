/**
 * THE SWITCH FOR ACTIONS OF LATER BATCHES.
 *
 * The booking page already shows the buttons for raising a dispute, rating the lab and the
 * admin's controls (close a dispute, clear flags, cancel with a full refund, process a refund),
 * because the next-action box is driven by the API's `allowedActions`. Their forms are not built
 * yet, so while this is `false` those buttons render disabled. Everything else on the booking page
 * is wired.
 *
 * The batch that builds one of them adds its handler to `LATER_ACTION_HANDLERS` in
 * `BookingDetailView.tsx`; a later action with a handler is enabled regardless of this switch.
 */
export const LATER_BATCH_ACTIONS_ENABLED = false;

/** Tooltip on a button whose form is not built yet. */
export const LATER_ACTION_HINT = 'Not available yet';
