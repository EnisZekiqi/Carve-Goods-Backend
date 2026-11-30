import { Router,Request, Response,NextFunction } from "express";
import { AdminController } from "../controller/admin.controller";
import jwt from 'jsonwebtoken';
import {
  authIpLimiter,
  loginIdentityLimiter,
  loginIpIdentityLimiter,
  otpIdentityLimiter,
  otpIpIdentityLimiter,
} from "../middleware/rateLimit";

export const verifyAdmin = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const adminToken = req.cookies?.adminToken;

  if (!adminToken) {
    return res.status(401).json({
      message: "Access Denied: No Token Provided",
    });
  }

  try {
    const verified = jwt.verify(adminToken, process.env.JWT_SECRET!);

    req.user = verified as any;
    next();
  } catch {
    // 401 tells the client that it may attempt the refresh flow.
    // 403 is reserved for an authenticated user lacking permission.
    return res.status(401).json({
      message: "Invalid or Expired Token!",
    });
  }
};

export const verifyOtp = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const verifyToken = req.cookies?.verifyToken;

  if (!verifyToken) {
    return res.status(401).json({
      message: "Access Denied: No Token Provided",
    });
  }

  try {
    const verified = jwt.verify(verifyToken, process.env.JWT_SECRET!);

    req.user = verified as any;
    next();
  } catch {
    // 401 tells the client that it may attempt the refresh flow.
    // 403 is reserved for an authenticated user lacking permission.
    return res.status(401).json({
      message: "Invalid or Expired Token!",
    });
  }
};

const router = Router()

router.post('/login', AdminController.logIn);
router.post('/verify-otp', authIpLimiter, otpIdentityLimiter, otpIpIdentityLimiter,verifyOtp, AdminController.verifyLogin);
router.post('/logout', AdminController.logOut);

//admin routes after login 

router.get('/users',verifyAdmin, AdminController.getUsers)
router.get('/settings',verifyAdmin,AdminController.getAdmin)
router.patch('/settings/email',verifyAdmin,AdminController.editEmail)
router.patch('/settings/password',verifyAdmin,AdminController.editPassword)
router.get('/dashboard',verifyAdmin,AdminController.getDashboard)
router.get('/products',verifyAdmin,AdminController.getProducts)
router.patch('/products/:productId',verifyAdmin,AdminController.editProduct)
router.delete('/products/:productId',verifyAdmin,AdminController.deleteProduct)
export const adminRouter = router