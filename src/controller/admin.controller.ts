import { Request, Response } from "express";
import { AdminAuthError, AdminService } from "../service/admin.service";

export class AdminController { ///DemoAdmin!123  admin.one@example.test
  static async logIn(req: Request, res: Response): Promise<void> {
    try {
      const { email, password } = req.body as {
        email?: unknown;
        password?: unknown;
      };
      if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
        res.status(400).json({ error: "Email and password are required." });
        return;
      }

      const result = await AdminService.startLogin(email, password);

       const isProduction = process.env.NODE_ENV === "production";

      res.cookie("verifyToken", result.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: isProduction,
        path: "/",
        maxAge: 60 * 60 * 1000,
      });
      res.status(200).json({ message: "If the credentials are valid, a verification code has been emailed." });
    } catch (error) {
      if (error instanceof AdminAuthError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error("Admin login initiation failed:", error);
      res.status(500).json({ error: "Unable to start admin login." });
    }
  }

  static async verifyLogin(req: Request, res: Response): Promise<void> {
    try {
      const { email, code } = req.body as {
        email?: unknown;
        code?: unknown;
      };
      if (
        typeof email !== "string" ||
        typeof code !== "string" ||
        !email.trim() ||
        !/^\d{6}$/.test(code)
      ) {
        res.status(400).json({ error: "A valid email and six-digit code are required." });
        return;
      }

      const result = await AdminService.verifyLogin(email, code);
      const isProduction = process.env.NODE_ENV === "production";
      res.cookie("adminToken", result.token, {
        httpOnly: true,
        sameSite: "strict",
        secure: isProduction,
        path: "/",
        maxAge: 60 * 60 * 1000,
      });
       res.cookie("verifyToken", "", {
        httpOnly: true,
        sameSite: "strict",
        secure: isProduction,
        path: "/",
        maxAge: 0,
    }); 
      res.status(200).json({
        message: "Admin login verified.",
        admin: result.admin,
      });
    } catch (error) {
      if (error instanceof AdminAuthError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      console.error("Admin OTP verification failed:", error);
      res.status(500).json({ error: "Unable to verify admin login." });
    }
  }
  static async logOut (req: Request, res: Response): Promise<void> {
    try{
      const isProduction = process.env.NODE_ENV === "production";
     res.cookie("adminToken", "", {
        httpOnly: true,
        sameSite: "strict",
        secure: isProduction,
        path: "/",
        maxAge: 0,
    });          
            res.status(200).json({message:"Logged out successfully!"});
        }catch(error:any){
            res.status(400).json({ error: error.message });
        }

  }
}