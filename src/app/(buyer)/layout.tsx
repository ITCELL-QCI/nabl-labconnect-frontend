import { RoleShell } from '@/components/shell/SessionShell';
import { LiveShell } from '@/features/shell/LiveShell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RoleShell role="buyer" badgesSource={LiveShell}>
      {children}
    </RoleShell>
  );
}
