import { describe, expect, it } from 'vitest';
import {
  buildDashboardViewCookieString,
  DASHBOARD_VIEW_COOKIE,
  parseDashboardViewMode,
  readDashboardViewCookieFromString,
} from '@/lib/dashboard-view';

describe('dashboard-view: cookie parsing & serialization', () => {
  it('parses card and list values case-insensitively and defaults unknown values to list', () => {
    expect(parseDashboardViewMode('card')).toBe('card');
    expect(parseDashboardViewMode('  CARD  ')).toBe('card');
    expect(parseDashboardViewMode('list')).toBe('list');
    expect(parseDashboardViewMode(undefined)).toBe('list');
    expect(parseDashboardViewMode(null)).toBe('list');
    expect(parseDashboardViewMode('grid')).toBe('list');
  });

  it('extracts saved view preference from cookie headers cleanly', () => {
    const header = `theme=dark; ${DASHBOARD_VIEW_COOKIE}=card; sb-token=abc`;
    expect(readDashboardViewCookieFromString(header)).toBe('card');
    expect(readDashboardViewCookieFromString(`${DASHBOARD_VIEW_COOKIE}=list`)).toBe('list');
    expect(readDashboardViewCookieFromString('theme=dark')).toBeNull();
    expect(readDashboardViewCookieFromString(`${DASHBOARD_VIEW_COOKIE}=unknown`)).toBeNull();
  });

  it('serializes a 1-year SameSite=Lax path=/ cookie string', () => {
    const cookie = buildDashboardViewCookieString('card');
    expect(cookie).toContain(`${DASHBOARD_VIEW_COOKIE}=card`);
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('Max-Age=31536000');
    expect(cookie).toContain('SameSite=Lax');
  });
});
