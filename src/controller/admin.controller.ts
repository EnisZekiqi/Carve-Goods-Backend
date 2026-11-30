import { Request, Response } from "express";
import { AdminAuthError, AdminService } from "../service/admin.service";
import { ProductSortOrder } from "../repository/products";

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
      const verifyToken = req.cookies?.verifyToken;
      if (!verifyToken) {
        res.status(401).json({ error: "Verification token is missing." });
        return;
      }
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
         if (error.clearVerificationCookie) {
          res.clearCookie("verifyToken", {
            httpOnly: true,
            sameSite: "strict",
            secure: process.env.NODE_ENV === "production",
            path: "/",
          });
        }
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
  static async getUsers(req:Request,res:Response){
    try{
     const page = parseInt(req.query.page as string,10) || 1 
      const limit = parseInt(req.query.limit as string, 10) || 10;
       const search = (req.query.search as string) || '';
      const requestedOrder = typeof req.query.sortBy === 'string'
        ? req.query.sortBy.toLowerCase()
         : 'asc';
        const sortBy: ProductSortOrder = requestedOrder === 'desc'
         ? 'desc'
        : 'asc';
      const users = await AdminService.getUsers(page,limit,search,sortBy);
      res.status(200).json({
      success: true,
      users: users.users,
      pagination: {
        page: users.page,
        limit: users.limit,
        total: users.total,
        totalPages: users.totalPages,
      },
    });
    }catch(error){
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
  static async getAdmin(req:Request,res:Response){
    try {
      const adminId = req.user?.id
      if (!adminId) {
        res.status(400).json({error:'Unathorised '})
      }
      const admin = await AdminService.getAdmin(adminId)
      if (!admin){
      res.status(404).json({message:"User not found"})
       return
      }
      res.status(200).json({
        admin
      })
    } catch (error) {
       res.status(500).json({ error: "Internal Server Error" });
    }
  }
  static async editEmail(req:Request,res:Response){
    try {
      const adminId = req.user?.id
     const { currentPassword, newEmail } = req.body as {
        currentPassword?: unknown ;
        newEmail?: string;
      };
      if (!adminId) {
        res.status(400).json({error:'Unathorised '})
        return
      }
      if (
        typeof currentPassword !== "string" ||
        typeof newEmail !== "string" ||
        !currentPassword ||
        !newEmail
      ) {
        res.status(400).json({error:'Missing fields to continue'})
        return
      }

        const result = await AdminService.editEmail(
      adminId,
      currentPassword,
      newEmail
    );

    const isProduction = process.env.NODE_ENV === "production";

    res.clearCookie("adminToken", {
      httpOnly: true,
      sameSite: "strict",
      secure: isProduction,
      path: "/",
    });

    return res.status(200).json({
      message: "Password updated successfully",
      result,
    });
    }  catch (error) {
      if (error instanceof AdminAuthError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }

      console.error(error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
  static async editPassword(req:Request,res:Response){
    try {
       const adminId = req.user?.id
     const { currentPassword, newPassword } = req.body as {
        currentPassword?: unknown ;
        newPassword?: string;
      };
      if (!adminId) {
        res.status(400).json({error:'Unathorised '})
        return
      }
      if (
        typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        !currentPassword ||
        !newPassword
      ) {
        res.status(400).json({error:'Missing fields to continue'})
        return
      }
      const result = await AdminService.editPassword(
          adminId,
          currentPassword,
          newPassword
        );

        const isProduction = process.env.NODE_ENV === "production";

        res.clearCookie("adminToken", {
          httpOnly: true,
          sameSite: "strict",
          secure: isProduction,
          path: "/",
        });

        return res.status(200).json({
          message: "Password updated successfully",
          result,
        });
    }  catch (error) {
      if (error instanceof AdminAuthError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }

      console.error(error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
  static async getDashboard(req:Request,res:Response){
    try {
      const adminId = req.user?.id
       if (!adminId) {
        res.status(400).json({error:'Unathorised '})
        return
      }
      const result = await AdminService.getDashboard(adminId)
      res.status(200).json({
        message:'Dashboard retrived successfully',
        result
      })
    } catch (error) {
       res.status(500).json({ error: "Internal Server Error" });
    }
  }
  static async getProducts(req:Request,res:Response){
    try{
      const adminId = req.user?.id
      const page = parseInt(req.query.page as string,10) || 1
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const search = (req.query.search as string) || '';
       if (!adminId) {
        res.status(400).json({error:'Unathorised '})
        return
      }
      const result = await AdminService.getProducts(page,limit,search)
      res.status(200).json({
        message:'Products retrived successfully',
        result
      })
    }catch(error){
       res.status(500).json({ error: "Internal Server Error" }); 
    }
  }
  static async editProduct(req:Request,res:Response){
    try{
      const adminId = req.user?.id
      const productId = req.params.productId
      const { name, description, price,stock } = req.body as {
        name?: string;
        description?: string;
        price?: string;
        stock?:number
      };
       if (!adminId) {
        res.status(400).json({error:'Unathorised '})
        return
      }
      if (!productId){
        res.status(400).json({error:'Product ID is required'})
        return
      }
      if(!name || !description || !price || !stock){
        res.status(400).json({error:'At least one field is required to update'})
        return
      }
      const result = await AdminService.editProducts(name,description,price,stock,productId)
      res.status(200).json({
        message:'Products updated successfully',
        result
      })
    }catch(error){
      res.status(500).json({ error: "Internal Server Error" }); 
    }
  }
  static async deleteProduct(req:Request,res:Response){
    try{
      const adminId = req.user?.id
      const productId = req.params.productId as string
       if (!adminId) {
        res.status(400).json({error:'Unathorised '})
        return
      }
      if (!productId){
        res.status(400).json({error:'Product ID is required'})
        return
      }
      const result = await AdminService.deleteProduct(productId)
      res.status(200).json({
        message:'Products deleted successfully',
        result
      })
    }catch(error){
      res.status(500).json({ error: "Internal Server Error" }); 
    }
  }
}