import { RoleShell } from '@/components/shell/SessionShell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <RoleShell role="admin">{children}</RoleShell>;
}
