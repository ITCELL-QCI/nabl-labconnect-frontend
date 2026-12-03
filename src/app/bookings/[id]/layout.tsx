import { SessionShell } from '@/components/shell/SessionShell';
import { LiveNavBadges } from '@/features/booking/LiveNavBadges';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <SessionShell required badgesSource={LiveNavBadges}>
      {children}
    </SessionShell>
  );
}
