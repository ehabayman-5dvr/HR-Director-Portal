import { normalizeEmail } from '@/lib/utils';

export interface SessionCandidate {
  email: string | null | undefined;
  fullName: string | null;
  avatarUrl: string | null;
}

export interface HrUser {
  email: string;
  role: 'admin' | 'hr_user';
  fullName: string | null;
  avatarUrl: string | null;
}

export type AllowlistVerificationResult =
  | { status: 'authorized'; user: HrUser }
  | { status: 'unauthenticated' }
  | { status: 'forbidden' }
  | { status: 'error' };

export interface AllowlistDeps {
  lookup: (normalizedEmail: string) => Promise<{ email: string; role: string } | null>;
  signOut: () => Promise<void>;
}

/**
 * Returns lookup keys for an email: the exact normalized email plus its
 * `@domain` wildcard key (e.g., `["sara@5d-vr.com", "@5d-vr.com"]`).
 */
export function getAllowlistKeys(normalizedEmail: string): string[] {
  const parts = normalizedEmail.split('@');
  if (parts.length !== 2) {
    return [normalizedEmail];
  }
  const [local, domain] = parts;
  if (!local || !domain) {
    return [normalizedEmail];
  }
  return [normalizedEmail, `@${domain}`];
}

/**
 * Resolves the matching allowlist row, giving exact email matches precedence
 * over `@domain` wildcard entries so individual users can be promoted to admin.
 */
export function resolveAllowlistMatch(
  normalizedEmail: string,
  rows: { email: string; role: string }[]
): { email: string; role: string } | null {
  const exact = rows.find((row) => row.email === normalizedEmail);
  if (exact) {
    return exact;
  }

  const keys = getAllowlistKeys(normalizedEmail);
  const domainKey = keys[1];
  if (!domainKey) {
    return null;
  }

  return rows.find((row) => row.email === domainKey) ?? null;
}

/**
 * Pure, framework-agnostic allowlist verifier.
 * Fails closed on DB errors and immediately signs out non-allowlisted accounts.
 */
export async function verifyAllowlistedSession(
  candidate: SessionCandidate | null,
  deps: AllowlistDeps
): Promise<AllowlistVerificationResult> {
  if (!candidate?.email) {
    return { status: 'unauthenticated' };
  }

  const normalized = normalizeEmail(candidate.email);
  if (!normalized) {
    return { status: 'unauthenticated' };
  }

  try {
    const allowed = await deps.lookup(normalized);
    if (!allowed) {
      await deps.signOut();
      return { status: 'forbidden' };
    }

    const role: HrUser['role'] = allowed.role === 'admin' ? 'admin' : 'hr_user';
    return {
      status: 'authorized',
      user: {
        email: normalized,
        role,
        fullName: candidate.fullName,
        avatarUrl: candidate.avatarUrl,
      },
    };
  } catch (err) {
    console.error('[auth] Allowlist verification failed:', err);
    return { status: 'error' };
  }
}
