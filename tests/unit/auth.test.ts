import { describe, expect, it, vi } from 'vitest';
import { getInitials, normalizeEmail } from '@/lib/utils';
import {
  getAllowlistKeys,
  resolveAllowlistMatch,
  verifyAllowlistedSession,
} from '@/lib/auth-core';

describe('utils: normalizeEmail & getInitials', () => {
  it('normalizes mixed-case and padded emails', () => {
    expect(normalizeEmail('  Sara.Ahmed@5DVR.com  ')).toBe('sara.ahmed@5dvr.com');
  });

  it('extracts two-letter initials from full name or email', () => {
    expect(getInitials('Sara Hassan')).toBe('SH');
    expect(getInitials('omar.khaled@5dvr.com')).toBe('OK');
    expect(getInitials('Admin')).toBe('AD');
    expect(getInitials('   ')).toBe('HR');
  });
});

describe('auth-core: verifyAllowlistedSession', () => {
  it('returns unauthenticated when no session user is present', async () => {
    const lookup = vi.fn();
    const signOut = vi.fn();

    const result = await verifyAllowlistedSession(null, { lookup, signOut });

    expect(result).toEqual({ status: 'unauthenticated' });
    expect(lookup).not.toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it('returns authorized with normalized email and role when allowlisted', async () => {
    const lookup = vi.fn().mockResolvedValue({ email: 'sara@5dvr.com', role: 'admin' });
    const signOut = vi.fn();

    const result = await verifyAllowlistedSession(
      { email: '  Sara@5DVR.com ', fullName: 'Sara Hassan', avatarUrl: null },
      { lookup, signOut }
    );

    expect(lookup).toHaveBeenCalledWith('sara@5dvr.com');
    expect(signOut).not.toHaveBeenCalled();
    expect(result).toEqual({
      status: 'authorized',
      user: {
        email: 'sara@5dvr.com',
        role: 'admin',
        fullName: 'Sara Hassan',
        avatarUrl: null,
      },
    });
  });

  it('signs out and returns forbidden when email is not on the allowlist', async () => {
    const lookup = vi.fn().mockResolvedValue(null);
    const signOut = vi.fn().mockResolvedValue(undefined);

    const result = await verifyAllowlistedSession(
      { email: 'intruder@gmail.com', fullName: 'Intruder', avatarUrl: null },
      { lookup, signOut }
    );

    expect(lookup).toHaveBeenCalledWith('intruder@gmail.com');
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ status: 'forbidden' });
  });

  it('fails closed and does not grant access if database lookup throws', async () => {
    const lookup = vi.fn().mockRejectedValue(new Error('Connection refused'));
    const signOut = vi.fn();

    const result = await verifyAllowlistedSession(
      { email: 'sara@5dvr.com', fullName: 'Sara', avatarUrl: null },
      { lookup, signOut }
    );

    expect(result).toEqual({ status: 'error' });
    expect(signOut).not.toHaveBeenCalled();
  });
});

describe('auth-core: domain wildcard & exact allowlist resolution', () => {
  it('builds exact email and @domain keys for valid emails', () => {
    expect(getAllowlistKeys('ehab@5d-vr.com')).toEqual(['ehab@5d-vr.com', '@5d-vr.com']);
    expect(getAllowlistKeys('invalid-email')).toEqual(['invalid-email']);
  });

  it('matches @5d-vr.com wildcard entry for company emails', () => {
    const rows = [{ email: '@5d-vr.com', role: 'hr_user' }];
    expect(resolveAllowlistMatch('ehab@5d-vr.com', rows)).toEqual({
      email: '@5d-vr.com',
      role: 'hr_user',
    });
  });

  it('gives exact email match precedence over @domain wildcard', () => {
    const rows = [
      { email: '@5d-vr.com', role: 'hr_user' },
      { email: 'ehab@5d-vr.com', role: 'admin' },
    ];
    expect(resolveAllowlistMatch('ehab@5d-vr.com', rows)).toEqual({
      email: 'ehab@5d-vr.com',
      role: 'admin',
    });
  });

  it('does not match external emails against @5d-vr.com', () => {
    const rows = [{ email: '@5d-vr.com', role: 'hr_user' }];
    expect(resolveAllowlistMatch('user@gmail.com', rows)).toBeNull();
  });

  it('matches explicit external emails by exact row', () => {
    const rows = [
      { email: '@5d-vr.com', role: 'hr_user' },
      { email: 'partner@external.com', role: 'hr_user' },
    ];
    expect(resolveAllowlistMatch('partner@external.com', rows)).toEqual({
      email: 'partner@external.com',
      role: 'hr_user',
    });
  });
});
