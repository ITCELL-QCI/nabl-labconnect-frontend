import { KeyValue } from '@/components/ui';
import { formatINR } from '@/lib/format';

/** All amounts are integer paise. The names match the contract's `Amounts`, so `{...amounts}` can be spread in. */
export interface PriceBreakdownProps {
  /** Sum of test prices × sample count, including any lab adjustment. */
  testsPaise: number;
  /** The lab's counter adjustment, already included in testsPaise. Shown as a sub-row when not zero. */
  priceAdjustmentPaise?: number;
  gstPaise: number;
  platformFeePaise: number;
  platformFeeGstPaise: number;
  totalPaise: number;
  /** Shown to the lab and the admin. */
  labNetPaise?: number;
  /** Shown to the admin: platform fee + commission. */
  platformRevenuePaise?: number;
  className?: string;
}

/** What the buyer pays, line by line, with the lab's and platform's shares for those allowed to see them. */
export function PriceBreakdown({
  testsPaise,
  priceAdjustmentPaise,
  gstPaise,
  platformFeePaise,
  platformFeeGstPaise,
  totalPaise,
  labNetPaise,
  platformRevenuePaise,
  className,
}: PriceBreakdownProps) {
  return (
    <KeyValue
      layout="amounts"
      className={className}
      items={[
        { label: 'Tests', value: formatINR(testsPaise) },
        priceAdjustmentPaise
          ? { label: 'incl. lab adjustment', value: formatINR(priceAdjustmentPaise, { signed: true }), small: true }
          : null,
        { label: 'GST on tests', value: formatINR(gstPaise) },
        { label: 'Platform fee + GST', value: formatINR(platformFeePaise + platformFeeGstPaise) },
        { label: 'Total', value: formatINR(totalPaise), strong: true },
        labNetPaise !== undefined ? { label: 'Lab payout', value: formatINR(labNetPaise) } : null,
        platformRevenuePaise !== undefined
          ? { label: 'Platform revenue', value: formatINR(platformRevenuePaise) }
          : null,
      ]}
    />
  );
}
