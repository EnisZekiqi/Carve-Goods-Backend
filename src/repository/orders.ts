import { db } from "../db";
import { cart_items, orderItems, orders, products } from "../db/schema";
import { and, eq, sql } from "drizzle-orm";

type CartItem = {
  cartId: string;
  productId: string;
  quantity: number;
  product: {
    price: string | number;
  };
};

export class OrderRepository {
  static async createOrder(
    userId: string,
    total: number,
    cartItems: CartItem[],
  ) {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .insert(orders)
        .values({
          userId,
          status: "pending",
          total: total.toFixed(2),
        })
        .returning();

      await tx.insert(orderItems).values(
        cartItems.map((item) => ({
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: String(item.product.price),
        })),
      );

      for (const item of cartItems) {
        const [updatedProduct] = await tx
          .update(products)
          .set({ stock: sql`${products.stock} - ${item.quantity}` })
          .where(
            sql`${products.id} = ${item.productId} AND ${products.stock} >= ${item.quantity}`,
          )
          .returning({ id: products.id });

        if (!updatedProduct) {
          throw new Error(`Insufficient stock for product ${item.productId}`);
        }
      }

      await tx.delete(cart_items).where(
        eq(cart_items.cartId, cartItems[0].cartId),
      );

      return order;
    });
  }
  static async getOrderByUserId(userId:string){
    return db.select().from(orders).where(eq(orders.userId,userId))
  }
  static async getOrderItemsByOrderIds(orderIds:string[]){
    return db.select().from(orderItems).where(sql`${orderItems.orderId} IN (${sql.join(orderIds, ",")})`)
  }

  /**
   * Returns the order together with each item and its product details.
   * The unit price comes from order_items so old orders keep their purchase price.
   */
  static async getOrderHistoryByUserId(userId: string) {
    return db
      .select({
        orderId: orders.id,
        status: orders.status,
        orderTotal: orders.total,
        orderCreatedAt: orders.createdAt,
        itemId: orderItems.id,
        productId: orderItems.productId,
        productName: products.name,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        itemTotal: sql<string>`(${orderItems.quantity} * ${orderItems.unitPrice})`,
      })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orders.userId, userId));
  }
  static async getOrderDetails(userId:string,orderId:string){
    return db.select({
      orderId: orders.id,
      status: orders.status,
      orderTotal: orders.total,
      orderCreatedAt: orders.createdAt,
      itemId: orderItems.id,
      productId: orderItems.productId,
      productName: products.name,
      quantity: orderItems.quantity,
      unitPrice: orderItems.unitPrice,
      itemTotal: sql<string>`(${orderItems.quantity} * ${orderItems.unitPrice})`,
    }).from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(and(eq(orders.userId, userId), eq(orders.id, orderId)))
  }

  static async cancelOrder(userId: string, orderId: string) {
    return db.transaction(async (tx) => {
      const [order] = await tx
        .select({
          id: orders.id,
          status: orders.status,
        })
        .from(orders)
        .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
        .limit(1);

      if (!order) {
        return null;
      }

      // Retrying cancellation is safe and idempotent.
      if (order.status === "cancelled") {
        return order;
      }

      if (order.status !== "pending") {
        throw new Error("ORDER_NOT_CANCELLABLE");
      }

      const items = await tx
        .select({
          productId: orderItems.productId,
          quantity: orderItems.quantity,
        })
        .from(orderItems)
        .where(eq(orderItems.orderId, orderId));

      const [cancelledOrder] = await tx
        .update(orders)
        .set({
          status: "cancelled",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(orders.id, orderId),
            eq(orders.userId, userId),
            eq(orders.status, "pending"),
          ),
        )
        .returning({
          id: orders.id,
          status: orders.status,
        });

      if (!cancelledOrder) {
        throw new Error("ORDER_NOT_CANCELLABLE");
      }

      for (const item of items) {
        await tx
          .update(products)
          .set({
            stock: sql`${products.stock} + ${item.quantity}`,
          })
          .where(eq(products.id, item.productId));
      }

      return cancelledOrder;
    });
  }
}
