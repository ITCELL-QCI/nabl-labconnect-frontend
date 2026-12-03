'use client';

import type { InvoiceType } from '@/contract';
import { Button, EmptyState, ErrorState, Icon, Loading, Panel, PanelHeader, Table, Td, Th } from '@/components/ui';
import { useOpenLink } from '@/features/files/hooks';
import { ApiError, CLIENT_ERROR_CODES, callApi } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatINR } from '@/lib/format';
import { useInvoices } from './hooks';

export const INVOICE_TYPE_LABEL: Record<InvoiceType, string> = {
  proforma: 'Proforma invoice',
  lab_tax: 'Lab’s tax invoice',
  platform_fee: 'Platform fee invoice',
};

/**
 * The booking's invoices: the proforma after acceptance, then the lab's tax invoice and the
 * platform fee invoice after payment (the lab sees its own two). Each download asks for a fresh
 * short-lived link.
 */
export function InvoicesPanel({ bookingId }: { bookingId: string }) {
  const invoices = useInvoices(bookingId, true);
  const { open, openingKey } = useOpenLink();

  const download = (invoiceId: string) =>
    open(invoiceId, async () => {
      const fresh = await callApi('bookingInvoicesList', { params: { id: bookingId }, query: { pageSize: 50 } });
      const link = fresh.items.find((invoice) => invoice.id === invoiceId)?.download;
      if (!link) {
        throw new ApiError(0, {
          code: CLIENT_ERROR_CODES.badResponse,
          message: 'The invoice PDF is still being prepared. Try again in a minute.',
        });
      }
      return link;
    });

  return (
    <Panel>
      <PanelHeader>
        <h2>Invoices</h2>
      </PanelHeader>
      {invoices.isPending ? (
        <Loading />
      ) : invoices.isError ? (
        <ErrorState title="Could not load the invoices" onRetry={() => invoices.refetch()}>
          {errorMessage(invoices.error)}
        </ErrorState>
      ) : invoices.data.items.length === 0 ? (
        <EmptyState title="No invoices yet." className="py-6">
          The proforma is issued when the lab accepts; tax invoices follow the payment.
        </EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Invoice</Th>
              <Th num>Amount</Th>
              <Th>
                <span className="sr-only">Download</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {invoices.data.items.map((invoice) => (
              <tr key={invoice.id}>
                <Td>
                  {INVOICE_TYPE_LABEL[invoice.type]}
                  <div className="text-[13px] text-muted">
                    {invoice.number} · {formatDate(invoice.issuedAt)}
                  </div>
                </Td>
                <Td num className="whitespace-nowrap">
                  {formatINR(invoice.amountPaise)}
                </Td>
                <Td num>
                  {invoice.download ? (
                    <Button
                      size="sm"
                      aria-label={`Download ${invoice.number}`}
                      disabled={openingKey === invoice.id}
                      onClick={() => download(invoice.id)}
                    >
                      <Icon name="download" size={16} />
                      {openingKey === invoice.id ? 'Opening…' : 'PDF'}
                    </Button>
                  ) : (
                    <span className="text-[13px] whitespace-nowrap text-muted">Being prepared</span>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}
