export const DASHBOARD_VIEW_COOKIE = 'hr-director-dashboard-view';
export const DASHBOARD_VIEW_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type DashboardViewMode = 'list' | 'card';

export function parseDashboardViewMode(
  raw: string | null | undefined
): DashboardViewMode {
  if (typeof raw !== 'string') {
    return 'list';
  }
  return raw.trim().toLowerCase() === 'card' ? 'card' : 'list';
}

export function readDashboardViewCookieFromString(
  cookieHeader: string
): DashboardViewMode | null {
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(';')) {
    const eqIndex = part.indexOf('=');
    if (eqIndex < 0) continue;
    const key = part.slice(0, eqIndex).trim();
    if (key !== DASHBOARD_VIEW_COOKIE) continue;
    const rawValue = part.slice(eqIndex + 1).trim();
    let decoded = rawValue;
    try {
      decoded = decodeURIComponent(rawValue);
    } catch {
      // Fall back to raw value if malformed URI sequence
    }
    const normalized = decoded.trim().toLowerCase();
    if (normalized === 'card') return 'card';
    if (normalized === 'list') return 'list';
    return null;
  }

  return null;
}

export function buildDashboardViewCookieString(mode: DashboardViewMode): string {
  return `${DASHBOARD_VIEW_COOKIE}=${mode}; Path=/; Max-Age=${DASHBOARD_VIEW_MAX_AGE_SECONDS}; SameSite=Lax`;
}
