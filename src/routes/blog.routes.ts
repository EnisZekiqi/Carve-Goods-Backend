import { Router } from "express";
import { BlogController } from "../controller/blog.controller";
import { NextFunction, Request,Response } from "express";
import jwt, { JwtPayload } from 'jsonwebtoken';

const router = Router()

const verifyToken = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const cookieToken = req.cookies?.token;
  const headerToken = req.headers.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice(7)
    : undefined;
  const token = cookieToken || headerToken;

  if (!token) {
    return res.status(401).json({
      message: "Unauthorized. No token provided.",
    });
  }

  try {
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET!
    ) as JwtPayload & { id: string; email?: string };

    req.user = decoded as any;

    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token.",
    });
  }}


router.post('/',BlogController.createBlog)
router.get('/',verifyToken,BlogController.getAllBlogs)
router.get('/blogs',verifyToken,BlogController.getBlogs)
router.get('/:id',BlogController.getBlogID)
router.put('/:id',BlogController.editBlog)
router.patch('/:id/toggle-rating', verifyToken,BlogController.toggleRating);
router.delete(`/:id`,BlogController.deleteBlog)
export const blogRouter = router
