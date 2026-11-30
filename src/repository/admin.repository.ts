import { and, desc, eq, gt, isNull, sql,ilike,or,asc ,count} from "drizzle-orm";
import { db } from "../db";
import { admin, adminVerification } from "../db/adminSchema";
import {contacts, orders, pending_users, products, users} from "../db/schema";

const MAX_OTP_ATTEMPTS = 5;

export class AdminRepository {
  static async findByEmail(email: string) {
    const result = await db.select().from(admin).where(eq(admin.email, email)).limit(1);
    return result[0] ?? null;
  }
  static async findById(adminId:string){
    const result = await db.select().from(admin).where(eq(admin.uuid,adminId)).limit(1)
    return result[0]?? null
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
      ))
      .orderBy(desc(adminVerification.createdAt))
      .limit(1);

    return result[0] ?? null;
  }

  static async recordFailedVerificationAttempt(
  id: string
): Promise<number | null> {
  const [result] = await db
    .update(adminVerification)
    .set({ attempts: sql`${adminVerification.attempts} + 1` })
    .where(and(
      eq(adminVerification.id, id),
      isNull(adminVerification.consumedAt),
      sql`${adminVerification.attempts} < ${MAX_OTP_ATTEMPTS}`,
    ))
    .returning({ attempts: adminVerification.attempts });

  return result?.attempts ?? null;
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

  static async getAllUsers(offset: number, limit: number, search: string, sortBy: string) {
   const term = search.trim()
   const filters = []
   if (term){
    filters.push(
      or(
      ilike(users.name, `%${term}%`),
    ),
    )
   }
    const where = filters.length ? and(...filters) : undefined;
   const sortName = sortBy === 'asc' ? asc(users.name) :desc(users.name)
  
   const [user,countRows]=await Promise.all([
        db.select().from(users).where(where).limit(limit || 10).offset(offset || 0).orderBy(sortName)
        ,db
        .select({ total: count() })
        .from(users)
        .where(where),
   ])
   return{
    user,
    total:countRows[0].total
   }
  }
  static async getAdmin(adminId:string){
    const result = await db.select().from(admin).where(eq(admin.uuid,adminId))
    return result[0] ?? null;
  }
 static async editEmail(adminId: string, newEmail: string) {
  const [result] = await db
    .update(admin)
    .set({ email: newEmail ,
       updatedAt: new Date()
    })
    .where(eq(admin.uuid, adminId))
    .returning();

  return result;
}
static async editPassword(adminId:string,newPassword:string){
  const [result] = await db.update(admin).set({password:newPassword,passwordUpdatedAt:new Date()}).where(eq(admin.uuid,adminId)).returning()
  return result
}
static async getEmails(){
  return db.select().from(contacts).limit(5).orderBy(asc(contacts.name))
}
static async countUsers(){
  const [result]= await db.select({
    total:count()
  }).from(users)
  return result.total
}
static async countPendingUsers(){
  const [result] = await db.select({
    total:count()
  }).from(pending_users)
  return result.total
}
static async countProducts(){
  const [result]= await db.select({
    total:count()
  }).from(products)
  return result.total
}
static async countOrders(){
  const[result] = await db.select({
    total:count()
  }).from(orders)
  return result.total
}
static async getAllProducts(offset:number,limit:number,search:string){
  const term = search.trim()
  const filters = []
  if (term){
   filters.push(
     or(
     ilike(products.name, `%${term}%`),
   ),
   )
  }
  const where = filters.length ? and(...filters) : undefined;
  const [product,countRows]=await Promise.all([
       db.select().from(products).where(where).limit(limit || 10).offset(offset || 0)
        ,db.select({ total: count() }).from(products).where(where),
  ])
  return{
   product,
   total:countRows[0].total
  }
}
static async editProduct(name:string,description:string,price:string,stock:number,productId:string){
  const [result] = await db.update(products).set({name,description,price,stock,updatedAt:new Date()}).where(eq(products.id,productId)).returning()
  return result
}
static async deleteProduct(productId:string){
  const [result] = await db.delete(products).where(eq(products.id,productId)).returning()
  return result
}
}
