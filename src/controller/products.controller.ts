import { NextFunction, Request,Response } from "express";
import { productService } from "../service/product.service";
import type { ProductSortOrder } from "../repository/products";
import {ProductSortBy} from "../repository/products";

export class ProductsController {
    static async getProducts(req:Request,res:Response){
          try {
    const products = await productService.getProducts()
      res.status(200).json(products)
        } catch (error) {
      res.status(500).json({error:'Internal server error'})
      }
    }

    static async getProducts2(req:Request,res:Response,next:NextFunction) {
        try {
            const userId = req.user?.id
            const page = parseInt(req.query.page as string,10) || 1 
            const limit = parseInt(req.query.limit as string, 10) || 10;
            const categoryId =
            typeof req.query.categoryId === "string"
                ? req.query.categoryId
                : undefined;
           const requestedOrder = typeof req.query.order === 'string'
             ? req.query.order.toLowerCase()
             : 'asc';
           const order: ProductSortOrder = requestedOrder === 'desc'
             ? 'desc'
             : 'asc';
             const requestedSortBy =
            typeof req.query.sortBy === "string"
                ? req.query.sortBy
                : "name";

            const sortBy: ProductSortBy =
            requestedSortBy === "price" ? "price" : "name";
            const search = (req.query.search as string) || '';
            const minPrice = req.query.minPrice
                ? Number(req.query.minPrice)
                : undefined;

                const maxPrice = req.query.maxPrice
                ? Number(req.query.maxPrice)
                : undefined;
            const [result,myFavorites]  = await Promise.all([
                productService.getPaginateProduct({
                page,
                limit,
                order,
                sortBy,
                search,
                minPrice,
                maxPrice,
                categoryId
            }),
            productService.getMyFavorites(userId)
            ]) 
            return res.status(200).json({
                success:true,
                categories:result.categories,
                data: result.items,
                myFavorites:myFavorites,
                pagination:{
                    page: result.page,
                    limit: result.limit,
                    total: result.total,
                    totalPages: result.totalPages
                }
            })
        } catch (error) {
            next(error)
        }
    }
    static async getProductById(req:Request,res:Response) {
        try {
            const {id} = req.params
           
            if (!id || typeof id !== 'string') {
                return res.status(400).json({error:"Missing ID"})
            }
            const productData = await productService.getProductById(id)
           return res.status(200).json({ 
            message: 'Success retrieving specific Product & others', 
            productData 
        });
         } catch (error) {
        console.error(error);

        return res.status(500).json({
            error: error instanceof Error ? error.message : String(error),
        });
        }
}
static async addCartItem (req:Request,res:Response) {
   const userId = req.user?.id
   const { productId, quantity } = req.body;
    try{
        if(!userId){
        res.status(401).json({message:"Unauthorized"})
         return
        }
        if(!productId || !quantity){
            res.status(400).json({message:"Product ID and Quantity are required"})
            return
        }
         const result = await productService.cartService(
            userId,
            productId,
            quantity
        )
        res.status(200).json({message:"Item added to cart successfully",cart:result})
    } catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
}
static async removeCartItem(req: Request, res: Response) {
  const userId = req.user?.id;
  const { productId } = req.params;

  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (typeof productId !== "string" || !productId) {
    return res.status(400).json({ message: "Product ID is required" });
  }

  try {
    const result = await productService.deleteService(userId, productId);

    if (!result) {
      return res.status(404).json({
        message: "Cart item not found",
      });
    }

    return res.status(200).json({
      message: "Item removed from cart successfully",
      item: result,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Internal server error",
    });
  }
}
static async updateCartItemQuantity(req:Request,res:Response){
    const userId = req.user?.id
    const { productId, quantity } = req.body;
    if (!userId){
        res.status(401).json({message:"Unauthorized"})
        return
    }
    if (
  typeof productId !== "string" ||
  !productId ||
  typeof quantity !== "number" ||
  !Number.isInteger(quantity) ||
  quantity < 1
) {
  return res.status(400).json({
    message: "productId and a positive integer quantity are required",
  });
}
    const result = await productService.updateCartItemQuantity(userId, productId, quantity)
    if (result === null) {
        res.status(404).json({ message: "Cart item not found" });
        return;
    }
    res.status(200).json({ message: "Cart item quantity updated successfully", cart: result });
}

static async getCartItems(req:Request,res:Response){
    const userId = req.user?.id
    try {
        if(!userId){
            res.status(401).json({message:"Unauthorized"})
            return
        }
        const cartItems = await productService.getCartItems(userId)
        res.status(200).json({cart:cartItems})
    } catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
}
static async sendEmail(req:Request,res:Response){
    const {name,email}=req.body
    try{
        if (!name || !email) {
        return res.status(400).json({error:"Missing email or name"})
    }
    const result = await productService.sendEmail(name,email)
    res.status(200).json({message:"Email sent successfully",result:result})
    }catch(error){
         res.status(500).json({message:"Internal server error"})
    }
}
static async makeReview(req:Request,res:Response){
    const userId = req.user?.id
    const {productId,rating} =req.body
    try{
    if(!userId){
        res.status(401).json({message:"Unauthorized"})
        return
    }
    if(!productId || !rating){
        res.status(400).json({message:"Product ID and Rating are required"})
        return
    }
    const result = await productService.makeReview(userId,productId,rating)
    res.status(200).json({message:"Review added successfully",review:result})
    }
    catch(error){
     res.status(500).json({message:"Internal server error"})
    }
}
static async getReviewProduct(req:Request,res:Response){
    const userId = req.user?.id
    const { productId } = req.params;
    try{
        if(!userId){
        res.status(401).json({message:"Unauthorized"})
        return
         }
        if(!productId){
            res.status(400).json({message:"Product ID is required"})
            return
        }
       const [reviews, myReview] = await Promise.all([
            productService.getReviewProduct(productId),
            productService.getUserReviewForProduct(userId, productId),
            ]);

           return res.status(200).json({
                message: "Reviews retrieved successfully",
                reviews: reviews.reviews,
                averageRating: reviews.averageRating,
                reviewCount: reviews.reviewCount,
                myReview,
                });
    }catch(error){
        res.status(500).json({message:"Internal server error"})
    }
}
static async makeFavorite(req:Request,res:Response){
    const userId = req.user?.id
    const {productId}=req.body
    try {
        if(!userId){
            res.status(401).json({message:"Unauthorized"})
            return
        }
        if (!productId) {
            res.status(404).json({message:"Product is not found "})
        }
        const result = await productService.createFavorite(userId,productId)
        return res.status(201).json({
            message:'Product added to favorites!',
            result
        })
    } catch (error) {
         res.status(500).json({message:"Internal server error"})
    }
}
static async getFavorites(req:Request,res:Response){
    const userId = req.user?.id
    try {
       if(!userId){
            res.status(401).json({message:"Unauthorized"})
            return
        }  
       const result = await productService.getMyFavorites(userId) 
       return res.status(200).json({
            message:'Product retrived to favorites!',
            result
        })
    } catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
}
static async removeFavorites(req:Request,res:Response){
    const userId = req.user?.id
     const { productId } = req.params;
    try {
         if(!userId){
            res.status(401).json({message:"Unauthorized"})
            return
        } 
        if (typeof productId !== "string" || !productId) {
                return res.status(400).json({ message: "Product ID is required" });
            }

        const result = await productService.removeFavorites(userId,productId)
        if (!result) {
            return res.status(404).json({ message: "Favorite not found" });
        }
        return res.status(200).json({
            message:"Product Removed from Favorites!",
            result
        })
    } catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
}
}
export class OrderController {
    static async orderFromCart(req:Request,res:Response){
        const userId = req.user?.id
        try {
        if(!userId){
            res.status(401).json({message:"Unauthorized"})
            return
        }
        const result = await productService.orderFromCart(userId)
        res.status(201).json({message:"Order placed successfully",order:result})
    }
        catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
    }
    static async orderHistory(req:Request,res:Response){
    const userId = req.user?.id
        try {
        if(!userId){
            res.status(401).json({message:"Unauthorized"})
            return
        }
        const result = await productService.orderHistory(userId)
        res.status(200).json({message:"Order placed successfully",order:result})
    }catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
}
static async orderDetails (req:Request,res:Response){
    const orderId = req.params.orderId
    const userId = req.user?.id
    try{
        if(!userId){
             res.status(401).json({message:"Unauthorized"})
            return
        }
        if(typeof orderId !== "string" || !orderId){
            res.status(400).json({message:"Order ID is required"})
            return
        }
        const result = await productService.getOrderDetails(userId, orderId)
        res.status(200).json({message:"Order details retrieved successfully", order: result})
    }catch(error){
        res.status(500).json({message:"Internal server error"})
    }
}

static async cancelOrder(req:Request,res:Response){
    const userId = req.user?.id
    const { orderId } = req.params

    if(!userId){
        return res.status(401).json({message:"Unauthorized"})
    }

    if(typeof orderId !== "string" || !orderId){
        return res.status(400).json({message:"Order ID is required"})
    }

    try {
        const result = await productService.cancelOrder(userId, orderId)

        if(!result){
            return res.status(404).json({message:"Order not found"})
        }

        return res.status(200).json({
            message:"Order cancelled successfully",
            order: result,
        })
    } catch (error) {
        if (error instanceof Error && error.message === "ORDER_NOT_CANCELLABLE") {
            return res.status(409).json({
                message:"This order can no longer be cancelled",
            })
        }

        return res.status(500).json({message:"Internal server error"})
    }
}

}
export class Categories {
    static async getCategories(req: Request, res: Response) {
        try{
            const result = await productService.getCategories()
            res.status(200).json({message:"Categories retrieved successfully", data: result})
        }catch (error){
            res.status(500).json({message:"Internal server error"})
        }
    }
}
