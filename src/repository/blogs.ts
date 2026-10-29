import { and, eq, isNull, like, sql,or,ilike } from "drizzle-orm";
import { db } from "../db";
import { randomUUID } from 'crypto';
import { blog,blogLikesTable } from "../db/schema";

interface RepoFindParams {
  limit: number;
  offset: number;
  search: string;
  sector: string;
  userId:string
}
export class BlogsRepository {
    static async insert(name: string, description: string, sector: string,rating:number) {
    const result = await db.insert(blog)
      .values({uuid: randomUUID(), name, description, sector,rating })
      .returning();
    return result[0];
  }
  static async getAll() {
    return db.select().from(blog).where(isNull(blog.deletedAt)).orderBy(blog.createdAt)
  }

 static async findMany({ limit, offset, search, sector, userId }: RepoFindParams) {
    const conditions: any[] = [isNull(blog.deletedAt)];
    if (sector) conditions.push(eq(blog.sector, sector));

    if (search.trim()) {
        const term = search.trim();
        conditions.push(
            or(
                ilike(blog.name, `%${term}%`),
                ilike(blog.description, `%${term}%`),
                ilike(blog.sector, `%${term}%`)
            )
        );
    }

    return await db
        // 💡 Explicitly select what you need. This mapping maps columns safely!
        .select({
            uuid: blog.uuid,
            name: blog.name,
            description: blog.description,
            sector: blog.sector,
            rating: blog.rating,
            tags: blog.tags,
            createdAt: blog.createdAt,
            // 💡 This returns true if the user liked it, false if they didn't!
            isLiked: sql<boolean>`CASE WHEN ${blogLikesTable.id} IS NOT NULL THEN true ELSE false END`
        })
        .from(blog)
        .leftJoin(
            blogLikesTable,
            and(
                eq(blogLikesTable.blogId, blog.uuid),
                eq(blogLikesTable.userId, userId)
            )
        )
        .where(and(...conditions))
        .limit(limit || 10)
        .offset(offset || 0)
        .orderBy(blog.createdAt);
}

static async count({ search, sector }: Pick<RepoFindParams, 'search' | 'sector'>) {
    const conditions :any[] =[isNull(blog.deletedAt)];

    if (sector) conditions.push(eq(blog.sector, sector));
    if (search) conditions.push(like(blog.name, `%${search}%`));

    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(blog)
      .where(and(...conditions));

    return result[0]?.count || 0;
  }

static async incrementRating(blogId:string,userId:string){

return await db.transaction(async (tx) => {
  await tx.insert(blogLikesTable).values({userId,blogId})

  
  await tx.update(blog).set({
    rating: sql`${blog.rating} + 1`
  }).where(eq(blog.uuid,blogId)).returning()
})
  
}

static async decrementRating(blogId:string,userId:string){

  return await db.transaction(async (tx) => {

    await tx.delete(blogLikesTable).where(and(
      eq(blogLikesTable.blogId, blogId),
      eq(blogLikesTable.userId, userId)
    ))

 await tx.update(blog).set({
    rating: sql`${blog.rating} - 1`
  }).where(eq(blog.uuid, blogId)).returning() 
})
 
}


  static async getID(id:string) {
    return await db.select().from(blog).where(eq(blog.uuid,id))
  }
  static async deleteBlog(id: string){
    return await db.update(blog).set({ deletedAt: new Date() }).where(eq(blog.uuid, id))
  }
static async update(id: string, data: { name: string; description: string; sector: string; rating: number }) {
    const result = await db
        .update(blog)
        .set({
            name: data.name,
            description: data.description,
            sector: data.sector,
            rating: data.rating
        })
        .where(eq(blog.uuid, id)) // Use blogTable.id or blogTable.uuid depending on your column type
        .returning({
            uuid: blog.uuid,
            name: blog.name,
            description: blog.description,
            sector: blog.sector,
            rating: blog.rating,
            createdAt: blog.createdAt
        });

    return result[0] || null;
}
}
