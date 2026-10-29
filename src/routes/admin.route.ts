import { Router } from "express";
import { AdminController } from "../controller/admin.controller";
import {
  authIpLimiter,
  loginIdentityLimiter,
  loginIpIdentityLimiter,
  otpIdentityLimiter,
  otpIpIdentityLimiter,
} from "../middleware/rateLimit";

const router = Router()

router.post('/login', AdminController.logIn);
router.post('/verify-otp', authIpLimiter, otpIdentityLimiter, otpIpIdentityLimiter, AdminController.verifyLogin);
router.post('/logout', AdminController.logOut);
export const adminRouter = router