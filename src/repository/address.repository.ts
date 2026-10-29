import { addresses } from "../db/schema";
import { randomUUID } from "crypto";
import { db } from "../db";
import { ilike, or, eq, sql, and, gte, lte, asc, desc,count } from "drizzle-orm";

export class AddressRepository {
    static async insertAddress(userId: string, recipientName: string, phone: string, addressLine1: string, addressLine2: string, city: string, postalCode: string, country: string, isDefault: boolean) {
        const result = await db.insert(addresses).values({
            userId,
            recipientName,
            phone,
            addressLine1,
            addressLine2,
            city,
            postalCode,
            country,
            isDefault,
        })
        .returning();
        return result[0];
    }
    static async getAddress(userId:string){
        const result = await db.select().from(addresses)
        .where(eq(addresses.userId,userId))
        return result
    }
    static async updateAddress(addressId: string, userId:string,recipientName?: string, phone?: string, addressLine1?: string, addressLine2?: string, city?: string, postalCode?: string, country?: string, isDefault?: boolean) {
        const updates: Record<string, unknown> = {};

    if (recipientName !== undefined) updates.recipientName = recipientName;
    if (phone !== undefined) updates.phone = phone;
    if (addressLine1 !== undefined) updates.addressLine1 = addressLine1;
    if (addressLine2 !== undefined) updates.addressLine2 = addressLine2;
    if (city !== undefined) updates.city = city;
    if (postalCode !== undefined) updates.postalCode = postalCode;
    if (country !== undefined) updates.country = country;
    if (isDefault !== undefined) updates.isDefault = isDefault;

    updates.updatedAt = new Date();
  if (isDefault !== true) {
  const [updated] = await db
    .update(addresses)
    .set(updates)
    .where(
      and(
        eq(addresses.id, addressId),
        eq(addresses.userId, userId),
      ),
    )
    .returning();

  return updated ?? null;
}

return db.transaction(async (tx) => {
  const [existingAddress] = await tx
    .select()
    .from(addresses)
    .where(
      and(
        eq(addresses.id, addressId),
        eq(addresses.userId, userId),
      ),
    );

  if (!existingAddress) {
    return null;
  }

  await tx
    .update(addresses)
    .set({
      isDefault: false,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(addresses.userId, userId),
        eq(addresses.isDefault, true),
      ),
    );

  const [updated] = await tx
    .update(addresses)
    .set({
      ...updates,
      isDefault: true,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(addresses.id, addressId),
        eq(addresses.userId, userId),
      ),
    )
    .returning();

  return updated ?? null;
});
}
static async Test (){
    
}
}