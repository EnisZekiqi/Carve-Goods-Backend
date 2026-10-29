import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db';
import { refreshSessions } from '../db/sessionSchema';

export class RefreshSessionsRepository {
  static async create({
    id,
    userId,
    tokenHash,
    familyId,
    expiresAt,
  }: {
    id: string;
    userId: string;
    tokenHash: string;
    familyId: string;
    expiresAt: Date;
  }) {
    const result = await db.insert(refreshSessions).values({
      id,
      userId,
      tokenHash,
      familyId,
      expiresAt,
    }).returning();

    return result[0];
  }

  static async revokeByTokenHash(tokenHash: string): Promise<void> {
    await db.update(refreshSessions)
      .set({ revokedAt: new Date() })
      .where(and(
        eq(refreshSessions.tokenHash, tokenHash),
        isNull(refreshSessions.revokedAt),
      ));
  }
}
