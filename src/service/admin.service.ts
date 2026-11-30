import crypto from "crypto";
import jwt from "jsonwebtoken";
import { AdminRepository } from "../repository/admin.repository";
import { hashPassword, verifyPassword } from "../utils/password";

const OTP_TTL_MS = 10 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export class AdminAuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly clearVerificationCookie = false,
  ) {
    super(message);
    this.name = "AdminAuthError";
  }
}

export class AdminService {
  private static hashOtp(code: string): string {
    const secret = process.env.OTP_SECRET;
    if (!secret) {
      throw new Error("OTP_SECRET is not configured.");
    }

    return crypto.createHmac("sha256", secret).update(code).digest("hex");
  }

  private static isPlaintextOtpTestingEnabled(): boolean {
    if (process.env.ADMIN_OTP_STORE_PLAINTEXT !== "true") {
      return false;
    }

    if (process.env.NODE_ENV === "production") {
      throw new Error("Plaintext OTP storage is only allowed outside production.");
    }

    return true;
  }

  static async startLogin(email: string, password: string): Promise<{ token: string }> {
    const plaintextOtpTesting = this.isPlaintextOtpTestingEnabled();
    if (!plaintextOtpTesting) {
      throw new Error(
        "OTP email delivery is not configured. Enable ADMIN_OTP_STORE_PLAINTEXT=true for local testing only.",
      );
    }

    const admin = await AdminRepository.findByEmail(email.trim().toLowerCase());
    if (!admin) {
      throw new AdminAuthError("Invalid email or password.", 401);
    }

    const passwordResult = await verifyPassword(password, admin.password);
    if (!passwordResult.valid) {
      throw new AdminAuthError("Invalid email or password.", 401);
    }

    if (passwordResult.needsRehash) {
      await AdminRepository.updatePassword(admin.uuid, await hashPassword(password));
    }

    const code = crypto.randomInt(100000, 1000000).toString();
    await AdminRepository.createVerification(
      admin.uuid,
      code,
      new Date(Date.now() + OTP_TTL_MS),
    );
    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const token = jwt.sign(
      {
        id: admin.uuid,
        email: admin.email,
        role: admin.role,
        authType: "admin",
      },
      jwtSecret,
      { expiresIn: "1h" },
    );

    return { token };
  }

  static async verifyLogin(email: string, code: string) {
    const plaintextOtpTesting = this.isPlaintextOtpTestingEnabled();
    const admin = await AdminRepository.findByEmail(email.trim().toLowerCase());
    if (!admin) {
      throw new AdminAuthError("Invalid or expired verification code.", 401);
    }

    const verification = await AdminRepository.findActiveVerification(admin.uuid);
    if (!verification) {
      // The verification row is also filtered out once the attempt limit is
      // reached. Clear the JWT cookie so the client cannot stay on the OTP
      // page until the JWT expires.
      throw new AdminAuthError(
        "Invalid or expired verification code.",
        401,
        true,
      );
    }
    if (verification.attempts >= MAX_OTP_ATTEMPTS) {
      throw new AdminAuthError(
        "Too many invalid verification attempts.",
        429,
        true,
      );
    }

    const submittedValue = plaintextOtpTesting ? code : this.hashOtp(code);
    const submittedHash = Buffer.from(submittedValue);
    const storedHash = Buffer.from(verification.codeHash);
    if (
      submittedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(submittedHash, storedHash)
    ) {
      // Use the value returned by the atomic update. The value read above is
      // stale for the fifth failed attempt because it is still 4 at that
      // point.
      const attempts = await AdminRepository.recordFailedVerificationAttempt(
        verification.id,
      );
      const exhausted =
        attempts === null || attempts >= MAX_OTP_ATTEMPTS;

      throw new AdminAuthError(
        exhausted
          ? "Too many invalid verification attempts."
          : "Invalid or expired verification code.",
        exhausted ? 429 : 401,
        exhausted,
      );
    }

    if (!(await AdminRepository.consumeVerification(verification.id))) {
      throw new AdminAuthError("Invalid or expired verification code.", 401);
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
      throw new Error("JWT_SECRET is not configured.");
    }

    const token = jwt.sign(
      {
        id: admin.uuid,
        email: admin.email,
        role: admin.role,
        authType: "admin",
      },
      jwtSecret,
      { expiresIn: "1h" },
    );

    return {
      admin: {
        uuid: admin.uuid,
        name: admin.name,
        email: admin.email,
        role: admin.role,
      },
      token,
    };
  }
  static async getUsers(page:number,limit:number,search:string,sortBy:string,) {
    const offset = (page - 1 )*limit
    const users = await AdminRepository.getAllUsers(offset,limit,search,sortBy);
    const safeUsers = users.user.map(({ password, ...user }) => user);
    return {
      users: safeUsers,
      total:users.total,
      page,
      limit,
      totalPages:Math.ceil(users.total / limit)
    };
  }
  static async getAdmin(adminId:string){
    const admin = await AdminRepository.getAdmin(adminId);
    const { password: _password, ...safeAdmin } = admin;
    return safeAdmin;
  }
  static async editEmail(adminId:string,currentPassword:string,newEmail:string){
    const admin = await AdminRepository.findById(adminId)
    if (!admin) {
      throw new AdminAuthError("Invalid or expired verification code.", 401);
    }
    const passwordResult = await verifyPassword(currentPassword, admin.password);
    if (!passwordResult.valid) {
      throw new AdminAuthError("Invalid email or password.", 401);
    }
    const cooldownMs = 5 * 24 * 60 * 60 * 1000;
    const cooldownFinished =
      Date.now() - admin.updatedAt.getTime() >= cooldownMs;

    if (!cooldownFinished) {
      throw new AdminAuthError(
    "You can only change your email every 5 days.",
    429
     );
    }
    const insert = await AdminRepository.editEmail(adminId,newEmail)
    return insert
  }
  static async editPassword(adminId:string,currentPassword:string,newPassword:string){
    const admin = await AdminRepository.findById(adminId)
    if (!admin) {
       throw new AdminAuthError("Invalid or expired verification code.", 401)
    }
     const passwordResult = await verifyPassword(currentPassword, admin.password);
    if (!passwordResult.valid) {
      throw new AdminAuthError("Invalid email or password.", 401);
    }
    const cooldownMs = 5 * 24 * 60 * 60 * 1000;
        const cooldownFinished =
      !admin.passwordUpdatedAt ||
      Date.now() - admin.passwordUpdatedAt.getTime() >= cooldownMs;

    if (!cooldownFinished) {
      throw new AdminAuthError(
        "You can only change your password every 5 days.",
        429
      );
}
    const insert = await AdminRepository.editPassword(adminId,await hashPassword(newPassword))
    return insert
  }
  static async getDashboard(adminId:string){
    const admin = await AdminRepository.findById(adminId)
    if (!admin) {
       throw new AdminAuthError("Invalid or expired verification code.", 401)
    }
     const { password: _password, ...safeAdmin } = admin;

    //line 2 of getting the information ///

    const emails = await AdminRepository.getEmails()
    const [totalUsers, totalPendingUsers, totalProducts,totalOrders] =
    await Promise.all([
      AdminRepository.countUsers(),
      AdminRepository.countPendingUsers(),
      AdminRepository.countProducts(),
      AdminRepository.countOrders()
    ]);

    return {
      safeAdmin,
      emails,
      stats:{
        totalUsers,totalPendingUsers,totalProducts,totalOrders
      }
    }
  }
  static async getProducts(page:number,limit:number,search:string){
    const offset = (page - 1 )*limit
    const products = await AdminRepository.getAllProducts(offset,limit,search);
    return {
      products:products.product,
      total:products.total,
      page,
      limit,
      totalPages:Math.ceil(products.total / limit)
    };
  }
  static async editProducts(name:string,description:string,price:string,stock:number,productId:string){
    const product = await AdminRepository.editProduct(name,description,price,stock,productId)
    return product
  }
  static async deleteProduct(productId:string){
    const product = await AdminRepository.deleteProduct(productId)
    return product
  }
}
