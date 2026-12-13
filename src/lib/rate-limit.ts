import crypto from 'node:crypto';
import { and, asc, eq, gte, lt } from 'drizzle-orm';
import { db } from '@/db';
import { publicUploadRateLimits } from '@/db/schema';

export interface RateLimitConfig {
  enabled: boolean;
  maxRequests: number;
  windowMinutes: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number | null;
  retryAfterSeconds: number | null;
}

function parseNonNegativeInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return fallback;
  }
  return parsed;
}

export function getRateLimitConfig(
  env: Record<string, string | undefined> = process.env
): RateLimitConfig {
  const maxRequests = parseNonNegativeInt(env.PUBLIC_UPLOAD_RATE_LIMIT_MAX, 1);
  const windowMinutes = parseNonNegativeInt(env.PUBLIC_UPLOAD_RATE_LIMIT_WINDOW_MINUTES, 60);

  if (maxRequests <= 0 || windowMinutes <= 0) {
    return {
      enabled: false,
      maxRequests: 0,
      windowMinutes: 0,
    };
  }

  return {
    enabled: true,
    maxRequests,
    windowMinutes,
  };
}

export function hashClientIp(ip: string, salt: string): string {
  return crypto.createHmac('sha256', salt).update(ip.trim()).digest('hex');
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }

  return '127.0.0.1';
}

function getRateLimitSalt(): string {
  const salt = process.env.RATE_LIMIT_SALT?.trim() || process.env.SUPABASE_SECRET_KEY?.trim();
  if (!salt) {
    throw new Error('RATE_LIMIT_SALT environment variable must be configured.');
  }
  return salt;
}

/**
 * Enforces an env-configurable sliding-window IP rate limit backed by PostgreSQL
 * via Drizzle, persisting only HMAC-SHA256 hashed IPs (never raw IP addresses).
 */
export async function checkAndRecordPublicUploadRateLimit(
  headers: Headers
): Promise<RateLimitCheckResult> {
  const config = getRateLimitConfig();
  if (!config.enabled) {
    return {
      allowed: true,
      remaining: null,
      retryAfterSeconds: null,
    };
  }

  const ip = extractClientIp(headers);
  const ipHash = hashClientIp(ip, getRateLimitSalt());
  const now = new Date();
  const windowMs = config.windowMinutes * 60 * 1000;
  const windowStart = new Date(now.getTime() - windowMs);

  const recentHits = await db
    .select({ createdAt: publicUploadRateLimits.createdAt })
    .from(publicUploadRateLimits)
    .where(
      and(
        eq(publicUploadRateLimits.ipHash, ipHash),
        gte(publicUploadRateLimits.createdAt, windowStart)
      )
    )
    .orderBy(asc(publicUploadRateLimits.createdAt));

  if (recentHits.length >= config.maxRequests) {
    const oldestInWindow = recentHits[0]?.createdAt ?? now;
    const resetAtMs = oldestInWindow.getTime() + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAtMs - now.getTime()) / 1000));
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  await db.insert(publicUploadRateLimits).values({ ipHash });

  // Opportunistically prune expired entries across the window table
  await db
    .delete(publicUploadRateLimits)
    .where(lt(publicUploadRateLimits.createdAt, windowStart));

  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - recentHits.length - 1),
    retryAfterSeconds: null,
  };
}
