import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { randomUUID } from 'crypto';
import { pending_users } from "../db/schema";
import { users } from "../db/schema";

export class PendingUsersRepository {
    static async insert(name: string, email: string, password: string, verificationCode: string, expiresAt: string) {
    const result = await db.insert(pending_users)
      .values({uuid: randomUUID(), name, email, password, verificationCode, expiresAt })
      .returning();
    return result[0];
  }
 
}

export class VerifyUserRepository {
    static async findUser(email: string, code: string) {
        const result = await db
            .select()
            .from(pending_users)
            .where(and(
              eq(pending_users.email, email),
              eq(pending_users.verificationCode, code)
            ));
        return result[0];
    }
}

export class UsersRepository {
  static async insert({ name, email, password }: { name: string; email: string; password: string }) {
    const result = await db.insert(users)
      .values({ 
        uuid: randomUUID(), 
        name, 
        email, 
        password 
      })
      .returning();
      
    return result[0];
  }
}
export class DeletePendingUser {
   static async delete(email: string): Promise<void> {
        // Pass 'pending_users' directly into .delete()
        await db
            .delete(pending_users)
            .where(eq(pending_users.email, email));
    }
}

export class LogInRepository {
 static async findByEmail(email: string) {
   const result = await db.select().from(users).where(eq(users.email, email));
   return result[0] ?? null;
 }
}

export class GetProfileRepository{
  static async getProfile(userId:string){
    const result = await db.select().from(users).where(eq(users.uuid,userId));
    return result[0] ?? null;
  }
}

export class UpdateNameRepository{
  static async updateName(userId:string,newName:string){
    const result = await db.update(users).set({
      name:newName
    }).where(eq(users.uuid,userId)).returning()
    return result[0] ?? null
  }
} 
export class UpdatePasswordRepository {
  static async updatePassword(userId:string,hashedPassword:string) {
    const result = await db.update(users).set({
      password:hashedPassword
    }).where(eq(users.uuid,userId)).returning()
     return result[0] ?? null
  }
}
