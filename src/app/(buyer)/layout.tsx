import { RoleShell } from '@/components/shell/SessionShell';
import { LiveNavBadges } from '@/features/booking/LiveNavBadges';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RoleShell role="buyer" badgesSource={LiveNavBadges}>
      {children}
    </RoleShell>
  );
}
