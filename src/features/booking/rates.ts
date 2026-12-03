'use client';

/**
 * The platform's current fee rates (`GET /settings/rates`, public), for the booking form's
 * estimate and the refund previews shown before the API acts. A booking's own stored amounts
 * always win once they exist.
 */
import { useQuery } from '@tanstack/react-query';
import { DEFAULT_SETTINGS, type FeeRates } from '@/contract';
import { callApi } from '@/lib/api';
import { refundRatesOf } from './refund';

/** The contract's defaults: used only until the live rates have loaded (or if they cannot be loaded). */
export const DEFAULT_FEE_RATES: FeeRates = {
  gstRateBps: DEFAULT_SETTINGS.gst_rate_bps,
  platformFeeRateBps: DEFAULT_SETTINGS.platform_fee_rate_bps,
  commissionRateBps: DEFAULT_SETTINGS.commission_rate_bps,
  cancellationFeeRateBps: DEFAULT_SETTINGS.cancellation_fee_rate_bps,
  intakeHandlingFeeRateBps: DEFAULT_SETTINGS.intake_handling_fee_rate_bps,
};

export const ratesKey = ['settings', 'rates'] as const;

/** The current rates: the live ones once loaded, the defaults until then. `live` says which. */
export function useFeeRates(): { rates: FeeRates; live: boolean } {
  const query = useQuery({
    queryKey: ratesKey,
    queryFn: () => callApi('publicRatesGet'),
    staleTime: 5 * 60_000,
  });
  return query.data ? { rates: query.data, live: true } : { rates: DEFAULT_FEE_RATES, live: false };
}

/** The two rates a refund preview needs. */
export function useRefundRates() {
  return refundRatesOf(useFeeRates().rates);
}
