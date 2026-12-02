'use client';

import { Banner, Button, Chip, FormError, KeyValue, Loading, Panel, PanelBody, PanelHeader, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { useAdminLab, useVerifyLabBankAccount } from './hooks';

/**
 * The payout bank account of the lab an approved application created, with the admin's verified mark.
 * The account is read from the admin's labs list. While that list cannot be loaded, the mark can still be
 * set: the answer of the verify call then shows the account.
 */
export function BankVerificationPanel({ labSiteId, labName, nablCertNo }: { labSiteId: string; labName: string; nablCertNo: string }) {
  const { toast } = useToast();
  const lab = useAdminLab(labSiteId, nablCertNo);
  const verify = useVerifyLabBankAccount();
  const account = lab.data?.bankAccount ?? null;
  const known = lab.data !== undefined && lab.data !== null;

  const mark = (verified: boolean) =>
    verify.mutate(
      { id: labSiteId, verified },
      { onSuccess: () => toast(verified ? `Bank account of ${labName} verified` : `Verified mark removed for ${labName}`) },
    );

  return (
    <Panel className="mt-0!">
      <PanelHeader>
        <h2 className="flex-1">Payout bank account</h2>
        {account ? account.verified ? <Chip tone="good">Verified</Chip> : <Chip tone="warn">Not verified</Chip> : null}
      </PanelHeader>
      <PanelBody>
        {lab.isPending ? (
          <Loading className="py-3" />
        ) : account ? (
          <>
            <KeyValue
              className="mt-0"
              items={[
                { label: 'Account holder', value: account.holderName },
                { label: 'Account number', value: account.accountNoMasked },
                { label: 'IFSC', value: account.ifsc },
              ]}
            />
            <p className="mb-3 text-[13px] text-muted">
              {account.verified
                ? 'The lab can be paid out to this account. If the lab replaces it, it has to be verified again.'
                : 'Check these details with the lab, then mark the account verified. Payouts need a verified account.'}
            </p>
            {account.verified ? (
              <Button variant="danger" size="sm" disabled={verify.isPending} onClick={() => mark(false)}>
                {verify.isPending ? 'Saving…' : 'Remove verified mark'}
              </Button>
            ) : (
              <Button variant="primary" disabled={verify.isPending} onClick={() => mark(true)}>
                {verify.isPending ? 'Saving…' : 'Mark bank account verified'}
              </Button>
            )}
          </>
        ) : known ? (
          <p className="text-[14px] text-muted">
            {labName} has not added a bank account yet. It appears here once the lab saves one on its profile.
          </p>
        ) : (
          <>
            <Banner tone="warn" title="The account details could not be loaded.">
              {lab.isError ? errorMessage(lab.error) : 'The lab was not found in the labs list.'} You can still mark the
              account verified; the saved account is shown after that.
            </Banner>
            <Button variant="primary" disabled={verify.isPending} onClick={() => mark(true)}>
              {verify.isPending ? 'Saving…' : 'Mark bank account verified'}
            </Button>
          </>
        )}
        <FormError>{verify.isError ? errorMessage(verify.error) : null}</FormError>
      </PanelBody>
    </Panel>
  );
}
