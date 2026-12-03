/**
 * THE SWITCH FOR ACTIONS OF LATER BATCHES.
 *
 * The booking page already shows the buttons for paying, sample slips, dispatch, intake,
 * deviation consent, reports, share links, disputes, ratings, cancelling after payment and the
 * admin's controls, because the next-action box is driven by the API's `allowedActions`.
 * Their forms are not built yet, so while this is `false` those buttons render disabled.
 *
 * The batch that builds one of them adds its handler to `LATER_ACTION_HANDLERS` in
 * `BookingDetailView.tsx`; a later action with a handler is enabled regardless of this switch.
 * Set this to `true` only to enable every remaining one at once.
 */
export const LATER_BATCH_ACTIONS_ENABLED = false;

/** Tooltip on a button whose form is not built yet. */
export const LATER_ACTION_HINT = 'Not available yet';
