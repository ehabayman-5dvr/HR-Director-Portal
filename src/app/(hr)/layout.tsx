import { requireHrUser } from '@/lib/auth';
import { HrHeader } from '@/components/hr-header';

export default async function HrWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireHrUser();

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg)] text-[var(--t)]">
      <HrHeader user={user} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
