import { ProductsRepository } from "../repository/products";
import type { ProductSortOrder,ProductSortBy } from "../repository/products";
import { OrderRepository } from "../repository/orders";

interface getProducts{
    page:number,
    limit:number,
    search?:string,
    order?:ProductSortOrder,
    sortBy?:ProductSortBy,
    minPrice?:number,
    maxPrice?:number,
    categoryId?:string
}
export class productService {
    static async getProducts() {
        return await ProductsRepository.getAll();
    }
    static async getPaginateProduct({page,limit,search,order,sortBy,minPrice,maxPrice,categoryId}:getProducts) {
        const offset = (page - 1 )*limit
      const result = await ProductsRepository.getPaginated({
          offset,
          limit,
          search,
          order,
          sortBy,
          minPrice,
          maxPrice,
          categoryId
        });

        return {
          categories:result.categories,
          items: result.items,
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        };
    }
   
static async getProductById(id: string) {
  const productData = await ProductsRepository.getID(id);

  return productData;
}
    static async cartService(
  userId: string,
  productId: string,
  quantity: number
) {
  const product = await ProductsRepository.getID(productId);
  const productData = product[0];

  if (!productData) {
    throw new Error('Product not found');
  }

  if (productData.stock < quantity) {
    throw new Error('Insufficient stock');
  }

  const userCart = await ProductsRepository.getCartByUserId(userId);

  if (!userCart) {
  const newCart = await ProductsRepository.createCart(userId);

  return ProductsRepository.addCartItem(
    newCart.id,
    productData.id,
    quantity
  );
}
return ProductsRepository.addCartItem(
  userCart.id,
  productData.id,
  quantity
);
}
static async deleteService(userId: string, productId: string) {
  const userCart = await ProductsRepository.getCartByUserId(userId);

  if (!userCart) {
    return null;
  }

  return ProductsRepository.removeProduct(userCart.id, productId);
}
static async getCartItems(userId: string) {
  const userCart = await ProductsRepository.getCartByUserId(userId);

  if (!userCart) {
    return [];
  }

  return ProductsRepository.getCartItems(userCart.id);
}
static async createFavorite(userId:string,productId:string){
  return ProductsRepository.createFavorites(userId,productId)
}
static async getMyFavorites(userId:string){
  return ProductsRepository.getMyFavorites(userId)
}
static async removeFavorites(userId:string,productId:string){
  return ProductsRepository.removeFavorites(userId,productId)
}
static async updateCartItemQuantity(
  userId: string,
  productId: string,
  quantity: number
) {
  const userCart = await ProductsRepository.getCartByUserId(userId);

  if (!userCart) {
    return null;
  }

  const product = await ProductsRepository.getID(productId);

  if (!product[0]) {
    throw new Error("Product not found");
  }

  if (quantity > product[0].stock) {
    throw new Error("Insufficient stock");
  }

  return ProductsRepository.updateCartItemQuantity(
    userCart.id,
    productId,
    quantity
  );
}
static async orderFromCart(userId:string){
   const userCart = await ProductsRepository.getCartByUserId(userId);

  if (!userCart) {
    return [];
  }
  const cartItems = await ProductsRepository.getCartItems(userCart.id);

  if (cartItems.length === 0) {
    throw new Error("Cart is empty");
  }
  for (const item of cartItems) {
    if (item.quantity > item.product.stock) {
      throw new Error(
        `Insufficient stock for product: ${item.product.name}`
      );
    }
  }
  const total = cartItems.reduce((sum, item) => {
    return sum + Number(item.product.price) * item.quantity;
  }, 0);


   return OrderRepository.createOrder(userId, total, cartItems);

}
static async orderHistory(userId:string){
  const rows = await OrderRepository.getOrderHistoryByUserId(userId);
  const history = new Map<string, {
    id: string;
    status: string;
    total: string;
    createdAt: Date;
    items: Array<{
      id: string;
      productId: string;
      productName: string;
      quantity: number;
      unitPrice: string;
      total: string;
    }>;
  }>();

  for (const row of rows) {
    let order = history.get(row.orderId);
    if (!order) {
      order = {
        id: row.orderId,
        status: row.status,
        total: row.orderTotal,
        createdAt: row.orderCreatedAt,
        items: [],
      };
      history.set(row.orderId, order);
    }

    order.items.push({
      id: row.itemId,
      productId: row.productId,
      productName: row.productName,
      quantity: row.quantity,
      unitPrice: row.unitPrice,
      total: row.itemTotal,
    });
  }

  return [...history.values()];
}
static async getOrderDetails(userId: string, orderId: string) {
  const order = await OrderRepository.getOrderDetails(userId, orderId);

  if (order.length === 0) {
    throw new Error("Order not found");
  }

  return order;
}
static async cancelOrder(userId: string, orderId: string) {
  return OrderRepository.cancelOrder(userId, orderId);
}
static async getCategories(){
  return await ProductsRepository.getCategories()
}
static async sendEmail(name:string,email:string){
    return await ProductsRepository.sendEmail(name,email)
}
static async makeReview(userId:string,productId:string,rating:number){
  const review = await ProductsRepository.makeReview(userId,productId,rating)
  return review
}
static async getReviewProduct(productId:string){
  return await ProductsRepository.getReviewProduct(productId)
}
static async getUserReviewForProduct(userId:string,productId:string){
   const result = await ProductsRepository.getUserReviewForProduct(
    userId,
    productId,
  );

  return result[0] ?? null;
}
}
