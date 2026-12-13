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
  } catch {
    return { status: 'error' };
  }
}
