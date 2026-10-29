import { BlogService, LogInService,RefreshService } from "../service/pendingUsers.service";
import { Request,Response } from "express";
import {VerifyService} from '../service/pendingUsers.service'
import { REFRESH_TOKEN_TTL_MS } from '../service/session.service';

export class PendingUserController {
    static async createUser(req:Request,res:Response):Promise<void> {
        try {
            const { name, email,password }: { name: string, email: string, password: string} = req.body;
            if (!name || !email || !password) {
                res.status(400).json({error:'Missing required fields'})
                return
            }
            const blog = await BlogService.registerUser(name, email, password);
            res.status(201).json({ message: 'Blog created', data: blog });
        } catch (error) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }
}

const isProd = process.env.NODE_ENV === "production";
const TOKEN_TTL_MS = 60 * 60 * 1000;

export function setAuthCookies(res: Response, token: string, refreshToken: string): void {
    res.cookie("token", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: isProd,
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/",
        maxAge: TOKEN_TTL_MS,
    });

    res.cookie("refreshToken", refreshToken, {
        httpOnly: true,
        sameSite: "strict",
        secure: isProd,
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/api/pending_user",
        maxAge: REFRESH_TOKEN_TTL_MS,
    });
}

export function clearAuthCookies(res: Response): void {
    res.cookie("token", "", {
        httpOnly: true,
        sameSite: "strict",
        secure: isProd,
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/",
        maxAge: 0,
    });
    res.clearCookie("refreshToken", {
        domain: process.env.COOKIE_DOMAIN || undefined,
        path: "/api/pending_user",
    });
}


export class CreateUserController {
    static async verifyCode(req: Request, res: Response): Promise<void> {
        try {
            const { email, code }: { email: string, code: string } = req.body;

            if (!email || !code) {
                res.status(400).json({ error: "Email and verification code are required." });
                return;
            }

           const { verifiedUser, token, refreshToken } = await VerifyService.verifyUserOtp(email, code);

            setAuthCookies(res, token, refreshToken);

            res.status(200).json({
                message: "Email successfully verified!",
                user: { uuid: verifiedUser.uuid, name: verifiedUser.name, email: verifiedUser.email }
            });
        } catch (error: any) {
            res.status(400).json({ error: error.message });
        }
    } 
}

export class LogInController {

    static async LogIn(req:Request,res:Response):Promise<void> {
        try {
            const {email,password}: { email: string, password: string } = req.body;
            if (!email || !password) {
                res.status(400).json({ error: "Email and password are required." });
                return;
            }

            const { user: verifiedUser, token, refreshToken } = await LogInService.logIn(email, password);

            setAuthCookies(res, token, refreshToken);

            res.status(200).json({
                message: "Logged in successfully!",
                user: { name: verifiedUser.name, email: verifiedUser.email },
            });

        } catch (error:any) {
            res.status(400).json({ error: error.message });
        }
    }

    

static async LogOut(req:Request,res:Response):Promise<void>{
    try{
        await LogInService.logOut(req.cookies?.refreshToken);
        clearAuthCookies(res);
        res.status(200).json({message:"Logged out successfully!"});
    }catch(error:any){
        res.status(400).json({ error: error.message });
    }
}    
} 

export class RefreshController {
  static async Refresh(req: Request, res: Response): Promise<void> {
    try {
      const refreshToken = req.cookies.refreshToken;

      if (!refreshToken) {
        res.status(401).json({ error: "No refresh token provided." });
        return;
      }

      const { newAccessToken, newRefreshToken } = await RefreshService.rotateAccessToken(refreshToken);

      setAuthCookies(res, newAccessToken, newRefreshToken);

      res.status(200).json({ message: "Session refreshed successfully." });
    } catch (error: any) {
      clearAuthCookies(res);
      res.status(401).json({ error: "Session expired. Please log in again." });
    }
  }
}
export class ProfileController{
    static async getProfile(req:Request,res:Response) {
        const userId = req.user?.id
        try {
            if (!userId){
                res.status(401).json({message:"Unauthorized"})
                return
            }
            const user = await LogInService.getProfile(userId)
            if (!user){
                res.status(404).json({message:"User not found"})
                return
            }
            res.status(200).json({user})
        } catch (error) {
            res.status(500).json({message:"Internal Server Error"})
        }
    }
   
    static async updateName(req:Request,res:Response){
        const userId = req.user?.id
        const { name } = req.body
        try{
            if (!userId){
                res.status(401).json({message:"Unauthorized"})
                return
            }
            if (!name){
                res.status(400).json({message:"Name is required"})
                return
            }
            const updateUser = await LogInService.updateName(userId,name)
            res.status(200).json({message:"Name updated successfully!", user: updateUser})
        }catch(error){
        res.status(500).json({message:"Internal Server Error"})
        }
    }
    static async updatePassword(req:Request,res:Response) {
        const userId = req.user?.id
        const {currentPassword,newPassword}: { currentPassword: string, newPassword: string } = req.body;
        try {
             if (!userId){
                res.status(401).json({message:"Unauthorized"})
                return
            }
            if (!currentPassword && !newPassword){
                res.status(400).json({message:"Current Password & New Password is required"})
                return
            }
            const updatePassword = await LogInService.updatePassword(userId,currentPassword,newPassword)
            res.status(200).json({message:"Password updated successfully!", password: updatePassword})
        } catch (error) {
            res.status(500).json({message:"Internal Server Error"})
        }
    }
}
