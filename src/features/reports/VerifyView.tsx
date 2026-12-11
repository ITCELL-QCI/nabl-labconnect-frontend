'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { ulrParamsSchema, type VerifyReport } from '@/contract';
import {
  Banner,
  Button,
  Chip,
  ErrorState,
  Field,
  FileUpload,
  Icon,
  Input,
  KeyValue,
  Loading,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { isApiError } from '@/lib/api';
import { contractResolver, errorMessage } from '@/lib/forms';
import { formatDate } from '@/lib/format';
import { REPORT_STATUS_CHIP } from './ReportDialogs';
import { useVerify, useVerifyHash } from './hooks';

const ulrResolver = contractResolver(ulrParamsSchema, (values: { ulr: string }) => ({ ulr: values.ulr }));

/** "TC778126000041F" or null when the address holds nothing usable. */
export function readUlr(param: string | null): string | null {
  const parsed = ulrParamsSchema.safeParse({ ulr: param ?? '' });
  return parsed.success ? parsed.data.ulr : null;
}

function sampleText(sample: VerifyReport['sample']): string {
  return `${sample.grade ? `${sample.name}, ${sample.grade}` : sample.name}${sample.sampleRef ? ` (sample ${sample.sampleRef})` : ''}`;
}

function CheckPdf({ report }: { report: VerifyReport }) {
  const [file, setFile] = useState<File | null>(null);
  const check = useVerifyHash();
  const result = check.data;
  const latest = report.current.version;
  return (
    <Panel>
      <PanelHeader>
        <h2>Check a PDF</h2>
      </PanelHeader>
      <PanelBody>
        <p className="mb-3 text-[14px]">
          Choose the PDF you were given to check that it is the file the lab released under {report.ulr}. The file stays on
          your device: only its SHA-256 fingerprint is sent.
        </p>
        <FileUpload
          value={file}
          onChange={(next) => {
            setFile(next);
            check.reset();
          }}
          disabled={check.isPending}
        />
        <div className="mt-3 flex justify-end">
          <Button
            variant="primary"
            disabled={!file || check.isPending}
            onClick={() => file && check.mutate({ ulr: report.ulr, file })}
          >
            {check.isPending ? 'Checking…' : 'Check this PDF'}
          </Button>
        </div>
        {check.isError ? (
          <Banner tone="bad" className="mt-3" flush>
            {errorMessage(check.error)}
          </Banner>
        ) : null}
        {result ? (
          <div className="mt-3">
            {result.matches && result.matchedStatus === 'released' ? (
              <Banner tone="good" flush title="Genuine and current.">
                This PDF is version {result.matchedVersion} as released by the lab.
              </Banner>
            ) : result.matches ? (
              <Banner tone="warn" flush title="Genuine but out of date.">
                This PDF is version {result.matchedVersion}, which was replaced by version {latest}. Ask the lab for the current
                version.
              </Banner>
            ) : (
              <Banner tone="bad" flush title="No match.">
                This PDF is not a file the lab released under {report.ulr}. It may have been altered. Do not accept it.
              </Banner>
            )}
            <p className="mt-2 text-[13px] break-all text-muted">SHA-256 of your file: {result.sha256}</p>
          </div>
        ) : null}
      </PanelBody>
    </Panel>
  );
}

function Result({ ulr }: { ulr: string }) {
  const verify = useVerify(ulr);
  if (verify.isPending) return <Loading />;
  if (verify.isError) {
    if (isApiError(verify.error) && (verify.error.status === 404 || verify.error.code === 'VALIDATION_FAILED')) {
      return (
        <Banner tone="bad" title={`No report found for ${ulr}.`}>
          Check the number on the report. A report that cannot be found here should not be accepted.
        </Banner>
      );
    }
    return (
      <Panel>
        <ErrorState title="Could not check the report" onRetry={() => verify.refetch()}>
          {errorMessage(verify.error)}
        </ErrorState>
      </Panel>
    );
  }
  const report = verify.data;
  const older = report.versions.filter((version) => version.version !== report.current.version);
  return (
    <>
      <Panel>
        <PanelHeader>
          <Chip tone="good">
            <Icon name="check" size={14} /> Authentic, current version
          </Chip>
        </PanelHeader>
        <PanelBody>
          <KeyValue
            className="my-0"
            items={[
              { label: 'ULR', value: report.ulr },
              ...(report.reportNumber ? [{ label: 'Report number', value: report.reportNumber }] : []),
              { label: 'Issued by', value: `${report.lab.name}, ${report.lab.city} (NABL ${report.lab.nablCertNo})` },
              { label: 'Issued on', value: formatDate(report.current.releasedAt) },
              { label: 'Version', value: report.current.version },
              { label: 'Sample', value: sampleText(report.sample) },
              { label: 'Document hash', value: <span className="text-[13px] break-all">{report.current.sha256}</span> },
            ]}
          />
          {older.length ? (
            <p className="mt-3 text-[13px]">
              This report was amended. Earlier versions are superseded: a copy of one of them is no longer valid.
            </p>
          ) : null}
        </PanelBody>
        {report.versions.length > 1 ? (
          <Table>
            <thead>
              <tr>
                <Th>Version</Th>
                <Th>Status</Th>
                <Th>Released</Th>
                <Th>Document hash</Th>
              </tr>
            </thead>
            <tbody>
              {report.versions.map((version) => (
                <tr key={version.version}>
                  <Td>{version.version}</Td>
                  <Td>
                    <Chip tone={REPORT_STATUS_CHIP[version.status].tone}>
                      {version.status === 'released' ? 'Current' : REPORT_STATUS_CHIP[version.status].label}
                    </Chip>
                  </Td>
                  <Td className="whitespace-nowrap">{formatDate(version.releasedAt)}</Td>
                  <Td className="text-[13px]">{version.sha256.slice(0, 16)}…</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        ) : null}
      </Panel>
      <CheckPdf report={report} />
    </>
  );
}

/** Public verify page: a ULR's authenticity, version status and lab, and a PDF check by hash. */
export function VerifyView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const ulr = readUlr(params.get('ulr'));
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: ulrResolver, defaultValues: { ulr: params.get('ulr') ?? '' } });

  const submit = handleSubmit((values) => {
    router.replace(`${pathname}?ulr=${encodeURIComponent(values.ulr)}`, { scroll: false });
  });

  return (
    <>
      <PageHeader
        title="Verify a test report"
        sub="Anyone can check that a report is genuine and current by entering its ULR (Unique Lab Report number), then check the PDF itself."
      />
      <Panel className="mb-4">
        <form onSubmit={submit} noValidate className="flex flex-wrap items-start gap-3 p-[18px]">
          <Field
            label="ULR"
            className="min-w-[220px] flex-1"
            error={errors.ulr ? 'Enter the ULR printed at the top of the report: 6 to 40 letters and digits.' : undefined}
          >
            <Input placeholder="TC778126000041F" autoComplete="off" {...register('ulr')} />
          </Field>
          <Button type="submit" variant="primary" className="mt-[23px]">
            Check report
          </Button>
        </form>
      </Panel>
      {ulr ? <Result key={ulr} ulr={ulr} /> : null}
    </>
  );
}
