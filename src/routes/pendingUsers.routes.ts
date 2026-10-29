import { Router,Request, Response,NextFunction } from "express";
import { CreateUserController, LogInController, PendingUserController, RefreshController, ProfileController } from "../controller/pendingUser.controller";
import jwt from 'jsonwebtoken';
import {
  authIpLimiter,
  loginIdentityLimiter,
  loginIpIdentityLimiter,
  otpIdentityLimiter,
  otpIpIdentityLimiter,
  passwordChangeLimiter,
  registrationIdentityLimiter,
  registrationIpIdentityLimiter,
  refreshLimiter,
} from '../middleware/rateLimit';

const router = Router()

export const verifyToken = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({
      message: "Access Denied: No Token Provided",
    });
  }

  try {
    const verified = jwt.verify(token, process.env.JWT_SECRET!);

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

router.post('/', authIpLimiter, registrationIdentityLimiter, registrationIpIdentityLimiter, PendingUserController.createUser)
router.post('/register', authIpLimiter, otpIdentityLimiter, otpIpIdentityLimiter, CreateUserController.verifyCode)
router.post('/login', authIpLimiter, loginIdentityLimiter, loginIpIdentityLimiter, LogInController.LogIn)
router.post('/refresh', refreshLimiter, RefreshController.Refresh)
router.post('/logout',LogInController.LogOut)
router.get('/profile',verifyToken,ProfileController.getProfile)
router.patch('/profile/name',verifyToken,ProfileController.updateName)
router.patch('/profile/password',verifyToken,passwordChangeLimiter,ProfileController.updatePassword)
export const pendingUser = router
