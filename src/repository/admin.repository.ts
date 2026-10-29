import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "../db";
import { admin, adminVerification } from "../db/adminSchema";

const MAX_OTP_ATTEMPTS = 5;

export class AdminRepository {
  static async findByEmail(email: string) {
    const result = await db.select().from(admin).where(eq(admin.email, email)).limit(1);
    return result[0] ?? null;
  }

  static async updatePassword(adminUuid: string, password: string): Promise<void> {
    await db.update(admin).set({ password }).where(eq(admin.uuid, adminUuid));
  }

  static async createVerification(
    adminUuid: string,
    codeHash: string,
    expiresAt: Date,
  ) {
    return db.transaction(async (tx) => {
      await tx.delete(adminVerification)
        .where(eq(adminVerification.adminUuid, adminUuid));

      const [verification] = await tx.insert(adminVerification)
        .values({ adminUuid, codeHash, expiresAt })
        .returning({ id: adminVerification.id });

      return verification;
    });
  }

  static async findActiveVerification(adminUuid: string) {
    const result = await db.select()
      .from(adminVerification)
      .where(and(
        eq(adminVerification.adminUuid, adminUuid),
        isNull(adminVerification.consumedAt),
        gt(adminVerification.expiresAt, new Date()),
        sql`${adminVerification.attempts} < ${MAX_OTP_ATTEMPTS}`,
      ))
      .orderBy(desc(adminVerification.createdAt))
      .limit(1);

    return result[0] ?? null;
  }

  static async recordFailedVerificationAttempt(id: string): Promise<void> {
    await db.update(adminVerification)
      .set({ attempts: sql`${adminVerification.attempts} + 1` })
      .where(and(
        eq(adminVerification.id, id),
        isNull(adminVerification.consumedAt),
        sql`${adminVerification.attempts} < ${MAX_OTP_ATTEMPTS}`,
      ));
  }

  static async consumeVerification(id: string): Promise<boolean> {
    const result = await db.update(adminVerification)
      .set({ consumedAt: new Date() })
      .where(and(
        eq(adminVerification.id, id),
        isNull(adminVerification.consumedAt),
        gt(adminVerification.expiresAt, new Date()),
        sql`${adminVerification.attempts} < ${MAX_OTP_ATTEMPTS}`,
      ))
      .returning({ id: adminVerification.id });

    return result.length > 0;
  }

  static async deleteVerification(id: string): Promise<void> {
    await db.delete(adminVerification).where(eq(adminVerification.id, id));
  }
}
