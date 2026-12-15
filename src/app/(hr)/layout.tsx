import { requireHrUser } from '@/lib/auth';
import { HrHeader } from '@/components/hr-header';

export default async function HrWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireHrUser();

  return (
    <div className="flex flex-1 flex-col text-[var(--t)]">
      <HrHeader user={user} />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
