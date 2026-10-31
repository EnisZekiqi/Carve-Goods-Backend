import { randomUUID } from "crypto";
import { ilike, or, eq, sql, and, gte, lte, asc, desc,count,gt,ne } from "drizzle-orm";
import { db } from "../db";
import { cart, cart_items, categories, products,contacts,reviews, favorites } from "../db/schema";

export type ProductSortOrder = "asc" | "desc";
export type ProductSortBy = "name" | "price";

interface GetPaginatedParams {
  offset: number;
  limit: number;
  search?: string;
  order?: ProductSortOrder;
   sortBy?: ProductSortBy
  minPrice?: number;
  maxPrice?: number;
  categoryId?: string;
}

export class ProductsRepository {
  static async getAll() {
    return db.select().from(products).orderBy(products.createdAt);
  }

  static async getPaginated({
    offset,
    limit,
    search = "",
    order = "asc",
    sortBy = "name",
    minPrice,
    maxPrice,
    categoryId=""
  }: GetPaginatedParams) {
    const term = search.trim();
    const filters = [];

    if (categoryId) {
      filters.push(eq(products.categoryId, categoryId));
    }

    if (term) {
      filters.push(
        or(
          ilike(products.name, `%${term}%`),
          ilike(products.description, `%${term}%`),
        ),
      );
    }
    if (minPrice !== undefined) {
      filters.push(gte(products.price, String(minPrice)));
    }
    if (maxPrice !== undefined) {
      filters.push(lte(products.price, String(maxPrice)));
    }

    const sortExpression =
      sortBy === "price"
    ? order === "desc"
      ? desc(products.price)
      : asc(products.price)
    : order === "desc"
      ? desc(products.name)
      : asc(products.name);

    const where = filters.length ? and(...filters) : undefined;
    const [categoriesItems,items, countRows] = await Promise.all([
      db.select({
        id: categories.id,
        name: categories.name,
        
      }).from(categories),
      db
        .select({
          id: products.id,
        name: products.name,
        price: products.price,
        stock: products.stock,
        imageUrl: products.imageUrl,
        createdAt: products.createdAt,
        updatedAt: products.updatedAt,
        categoryId: products.categoryId,
        categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(where)
        .limit(limit || 10)
        .offset(offset || 0)
        .orderBy(sortExpression),
      db
        .select({ total: count() })
        .from(products)
        .where(where),
    ]);

    return {
      categories:categoriesItems,
      items,
      total: countRows[0].total,
    };
  }

  // repository
static async getID(id: string) {
  const [specificProduct] = await db
    .select()
    .from(products)
    .where(eq(products.id, id))
    .limit(1);

  if (!specificProduct) {
    return null;
  }

  const otherProducts = await db
    .select()
    .from(products)
    .where(
      and(
        eq(products.categoryId, specificProduct.categoryId),
        ne(products.id, id)
      )
    )
    .limit(5);

  return {
    specificProduct,
    otherProducts,
  };
}
  static async createFavorites(userId:string,productId:string){
    const rows = await db
    .insert(favorites)
    .values({ userId:userId , productId:productId })
    .returning();

  return rows[0];
  }
 static async getMyFavorites(userId:string){
  return db
    .select({
      id:products.id,
      productName: products.name,
      productStock: products.stock,
    })
    .from(products)
    .innerJoin(favorites, eq(favorites.productId, products.id))
    .where(eq(favorites.userId, userId));
 } 
 static async removeFavorites(userId:string,productId:string){
  const rows = await db
    .delete(favorites)
    .where(
        and(
          eq(favorites.productId, productId),
          eq(favorites.userId, userId)
        )
    )
    .returning();

  return rows[0] ?? null;
 }
 static async getCartByUserId(userId: string) {
  const rows = await db
    .select()
    .from(cart)
    .where(eq(cart.user_id, userId));

  return rows[0] ?? null;
}

 static async createCart(userId: string) {
  const rows = await db
    .insert(cart)
    .values({ user_id: userId })
    .returning();

  return rows[0];
}
 static async addCartItem(
  cartId: string,
  productId: string,
  quantity: number
) {
  const result = await db
    .insert(cart_items)
    .values({ cartId, productId, quantity })
    .onConflictDoUpdate({
      target: [cart_items.cartId, cart_items.productId],
      set: {
        quantity: sql`${cart_items.quantity} + ${quantity}`,
      },
    })
    .returning();

  console.log("Cart item saved:", result);

  return result;
}
static async getCartItems(cartId: string) {
  return db
    .select({
      id: cart_items.id,
      cartId: cart_items.cartId,
      productId: cart_items.productId,
      quantity: cart_items.quantity,
      product: {
        id: products.id,
        name: products.name,
        description: products.description,
        price: products.price,
        stock: products.stock,
        imageUrl: products.imageUrl,
      },
    })
    .from(cart_items)
    .innerJoin(
      products,
      eq(cart_items.productId, products.id)
    )
    .where(eq(cart_items.cartId, cartId));
}
static async updateCartItemQuantity(
  cartId: string,
  productId: string,
  quantity: number
) {
  const rows = await db
    .update(cart_items)
    .set({ quantity })
    .where(
      and(
        eq(cart_items.cartId, cartId),
        eq(cart_items.productId, productId)
      )
    )
    .returning();

  return rows[0] ?? null;
}
static async removeProduct(cartId: string, productId: string) {
  const rows = await db
    .delete(cart_items)
    .where(
      and(
        eq(cart_items.cartId, cartId),
        eq(cart_items.productId, productId)
      )
    )
    .returning();

  return rows[0] ?? null;
}
static async getCategories(){
  return db.select({
    id: categories.id,
    name: categories.name,
    productCount: sql`COUNT(${products.id})`
  }).from(categories).leftJoin(products,eq(categories.id,products.categoryId)).groupBy(categories.id)
}
static async sendEmail(name:string,email:string){
  const findEmail = await db.select().from(contacts).where(eq(contacts.email, email));
  if (findEmail.length > 0) {
    throw new Error("Email already exists. Please try a different one.");
  }
  return db.insert(contacts).values({uuid:randomUUID(), name, email }).returning()
}

static async makeReview(userId:string,productId:string,rating:number){
  return db.insert(reviews).values({
    id: randomUUID(),
    productId,
    userId,
    rating
  }).returning()
}  
static async getReviewProduct(productId:string){
  const specificReview = await db.select().from(reviews).where
  (eq(reviews.productId,productId)).orderBy(desc(reviews.createdAt))
  const [summary] = await db
    .select({
      averageRating: sql<string>`coalesce(avg(${reviews.rating}), 0)`,///// return 0 when reviews.rating is null as a fallback coalesnce does that 
      reviewCount: count(),
    })
    .from(reviews)
    .where(eq(reviews.productId, productId));
    return {
      reviews:specificReview,
      averageRating:Number(summary.averageRating),
      reviewCount: Number(summary.reviewCount),
    }
}
static async getUserReviewForProduct(userId:string,productId:string){
  return db.select().from(reviews).where(and(
    eq(reviews.userId,userId),
    eq(reviews.productId,productId)
  )).limit(1)
}

}
