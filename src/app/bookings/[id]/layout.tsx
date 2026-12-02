import { SessionShell } from '@/components/shell/SessionShell';

export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionShell required>{children}</SessionShell>;
}
