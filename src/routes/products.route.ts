import { Router } from "express";
import { ProductsController,OrderController,Categories } from "../controller/products.controller";
import {verifyToken} from "../routes/pendingUsers.routes"
const router = Router()
router.get('/products',verifyToken,ProductsController.getProducts2)
router.get('/products/:id',verifyToken,ProductsController.getProductById)

router.post('/cart/items',verifyToken,ProductsController.addCartItem)
router.delete('/cart/items/:productId',verifyToken,ProductsController.removeCartItem)
router.get('/user/cart',verifyToken,ProductsController.getCartItems)
router.patch('/cart/items/quantity',verifyToken,ProductsController.updateCartItemQuantity)

router.post('/orders',verifyToken,OrderController.orderFromCart)
router.post('/orders/:orderId/cancel',verifyToken,OrderController.cancelOrder)
router.get('/orders',verifyToken,OrderController.orderHistory)
router.get('/orders/:orderId',verifyToken,OrderController.orderDetails)

router.get('/categories/',verifyToken,Categories.getCategories)
router.post('/email',ProductsController.sendEmail)

router.post('/review',verifyToken,ProductsController.makeReview)
router.get('/:productId/review',verifyToken,ProductsController.getReviewProduct)

router.post('/favorites',verifyToken,ProductsController.makeFavorite)
router.get('/favorites',verifyToken,ProductsController.getFavorites)
router.delete('/favorites/:productId',verifyToken,ProductsController.removeFavorites)
export const productsRouter = router
