import { cookies } from 'next/headers';
import { DashboardPageSkeleton } from '@/components/dashboard/dashboard-skeletons';
import {
  DASHBOARD_VIEW_COOKIE,
  parseDashboardViewMode,
} from '@/lib/dashboard-view';

export default async function DashboardLoading() {
  const cookieStore = await cookies();
  const viewMode = parseDashboardViewMode(
    cookieStore.get(DASHBOARD_VIEW_COOKIE)?.value
  );

  return <DashboardPageSkeleton viewMode={viewMode} />;
}
