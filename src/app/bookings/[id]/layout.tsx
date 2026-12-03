import { SessionShell } from '@/components/shell/SessionShell';
import { LiveShell } from '@/features/shell/LiveShell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SessionShell required badgesSource={LiveShell}>
      {children}
    </SessionShell>
  );
}
