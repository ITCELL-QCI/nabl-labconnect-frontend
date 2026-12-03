import { Table, Td, Th } from '@/components/ui';
import { formatINR } from '@/lib/format';

export interface BookingTestLine {
  id: string;
  parameter: string;
  product: string;
  method: string;
  /** Per sample; null was "price on request". */
  unitPricePaise: number | null;
  tatDays: number;
}

/** The booked tests with method, price per sample and turnaround. */
export function BookingTestsTable({ lines }: { lines: readonly BookingTestLine[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Test</Th>
          <Th>Method</Th>
          <Th num>Per sample</Th>
          <Th num>TAT</Th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <tr key={line.id}>
            <Td>
              {line.parameter}
              <div className="text-[13px] text-muted">{line.product}</div>
            </Td>
            <Td className="text-[13px]">{line.method}</Td>
            <Td num className="whitespace-nowrap">
              {line.unitPricePaise === null ? <span className="text-muted">On request</span> : formatINR(line.unitPricePaise)}
            </Td>
            <Td num className="whitespace-nowrap">
              {line.tatDays} d
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
