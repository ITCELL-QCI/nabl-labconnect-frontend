import type { Metadata } from 'next';
import { Brand, ThemeSegment } from '@/components/shell';
import { ButtonLink, Icon } from '@/components/ui';
import { SignIn } from '@/features/auth/SignIn';

export const metadata: Metadata = { title: 'Sign in' };

const FLOW = ['Search', 'Book', 'Lab accepts', 'Pay', 'Buyer sends sample', 'Lab checks in', 'Test', 'Report'];

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] max-[900px]:grid-cols-[minmax(0,1fr)]">
      <section className="flex flex-col justify-center gap-[22px] bg-brand p-[clamp(28px,6vw,72px)] text-white">
        <Brand />
        <h1 className="max-w-[15ch] text-[clamp(30px,4.2vw,46px)] leading-[1.08] tracking-[-.03em]">
          Find a NABL lab, book the test, get a signed report.
        </h1>
        <p className="max-w-[46ch] text-[17px] text-white/[.85]">
          Search accredited labs, book and pay online, send your sample, and get the lab’s report on the same portal.
        </p>
        <div className="flex flex-wrap items-center gap-[6px] text-[13px] text-white/[.88]">
          {FLOW.map((step) => (
            <span key={step} className="rounded-full border border-white/[.28] bg-white/10 px-[10px] py-[3px]">
              {step}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-[10px]">
          <ButtonLink href="/verify" variant="inverse">
            <Icon name="shield" /> Verify a report
          </ButtonLink>
        </div>
      </section>

      <section className="mx-auto flex w-full max-w-[620px] flex-col justify-center gap-[22px] p-[clamp(24px,5vw,56px)]">
        <div>
          <h2>Sign in</h2>
          <p className="mt-1 text-[13px] text-muted">Use the email and password for your organisation or lab. We then email you a code to finish signing in.</p>
        </div>
        <SignIn />
        <div>
          <h3 className="mb-2">Appearance</h3>
          <ThemeSegment className="max-w-[320px]" />
        </div>
      </section>
    </div>
  );
}
