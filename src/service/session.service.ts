import crypto from 'crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { db } from '../db';
import { refreshSessions } from '../db/sessionSchema';
import { RefreshSessionsRepository } from '../repository/refreshSessions';

export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function createRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export class SessionService {
  static async createRefreshSession(userId: string): Promise<string> {
    const token = createRefreshToken();
    const now = Date.now();

    await RefreshSessionsRepository.create({
      id: crypto.randomUUID(),
      userId,
      tokenHash: hashRefreshToken(token),
      familyId: crypto.randomUUID(),
      expiresAt: new Date(now + REFRESH_TOKEN_TTL_MS),
    });

    return token;
  }

  static async rotateRefreshToken(
    token: string,
  ): Promise<{ userId: string; refreshToken: string }> {
    const tokenHash = hashRefreshToken(token);
    const now = new Date();

    const result = await db.transaction(async (tx) => {
      const rows = await tx.select()
        .from(refreshSessions)
        .where(eq(refreshSessions.tokenHash, tokenHash));
      const session = rows[0];

      if (!session) {
        return { invalid: true as const };
      }

      if (session.revokedAt) {
        // A revoked token being presented again indicates token reuse.
        await tx.update(refreshSessions)
          .set({ revokedAt: now })
          .where(and(
            eq(refreshSessions.familyId, session.familyId),
            isNull(refreshSessions.revokedAt),
          ));
        return { invalid: true as const };
      }

      if (session.expiresAt <= now) {
        await tx.update(refreshSessions)
          .set({ revokedAt: now })
          .where(and(
            eq(refreshSessions.id, session.id),
            isNull(refreshSessions.revokedAt),
          ));
        return { invalid: true as const };
      }

      const newRefreshToken = createRefreshToken();
      const newSessionId = crypto.randomUUID();
      const updateResult = await tx.update(refreshSessions)
        .set({
          revokedAt: now,
          replacedBy: newSessionId,
        })
        .where(and(
          eq(refreshSessions.id, session.id),
          isNull(refreshSessions.revokedAt),
          gt(refreshSessions.expiresAt, now),
        ))
        .returning({ id: refreshSessions.id });

      if (updateResult.length === 0) {
        // Another request rotated this token concurrently. Revoke the family.
        await tx.update(refreshSessions)
          .set({ revokedAt: now })
          .where(and(
            eq(refreshSessions.familyId, session.familyId),
            isNull(refreshSessions.revokedAt),
          ));
        return { invalid: true as const };
      }

      await tx.insert(refreshSessions).values({
        id: newSessionId,
        userId: session.userId,
        tokenHash: hashRefreshToken(newRefreshToken),
        familyId: session.familyId,
        // Keep the original login expiry as an absolute session lifetime.
        expiresAt: session.expiresAt,
      });

      return {
        invalid: false as const,
        userId: session.userId,
        refreshToken: newRefreshToken,
      };
    });

    if (result.invalid) {
      throw new Error('Invalid or expired refresh token');
    }

    return result;
  }

  static async revokeRefreshToken(token: string): Promise<void> {
    await RefreshSessionsRepository.revokeByTokenHash(hashRefreshToken(token));
  }
}
