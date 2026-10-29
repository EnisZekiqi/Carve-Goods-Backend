import crypto from 'crypto';
import { VerifyUserRepository,GetProfileRepository,UpdateNameRepository,UpdatePasswordRepository } from "../repository/pendingUsers";
import { UsersRepository } from "../repository/pendingUsers";
import { PendingUsersRepository } from "../repository/pendingUsers"
import { DeletePendingUser } from '../repository/pendingUsers';
import { LogInRepository } from '../repository/pendingUsers';
import jwt from 'jsonwebtoken';
import 'dotenv/config';
import { hashPassword, verifyPassword } from "../utils/password";
import { SessionService } from "./session.service";
export class BlogService {
     static async registerUser(name: string, email: string, password: string) {

        const hashedPassword = await hashPassword(password);

        
        const otpCode = crypto.randomInt(100000, 999999).toString()
        const expiresDate = new Date(Date.now() + 10 * 60 * 1000)

        const newUser = await PendingUsersRepository.insert(
            name,
            email,
            hashedPassword,
            otpCode,
            expiresDate.toISOString()
        );

       
        
        const { password: hashedPasswordFromDb, ...safeUser } = newUser; 


        return safeUser;
  }
}


export class VerifyService {
    static async verifyUserOtp(email: string, submittedCode: string) {
        // 1. Fetch the pending user from the DB
        const pendingUser = await VerifyUserRepository.findUser(email,submittedCode);
        
        if (!pendingUser) {
            throw new Error("No registration request found for this email.");
        }

        // 2. Check if the OTP matches
       if (String(pendingUser.verificationCode) !== String(submittedCode)) {
            throw new Error("Invalid verification code.");
        }

        // 3. Check if the code has expired
        const now = new Date();
        const expiryDate = new Date(pendingUser.expiresAt);
        if (now > expiryDate) {
            throw new Error("Verification code has expired. Please request a new one.");
        }

      
        // 4. SUCCESS! Move them to the permanent users table
        const verifiedUser = await UsersRepository.insert({
            name: pendingUser.name,
            email: pendingUser.email,
            password: pendingUser.password // This is already the hashed password
        });
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not defined in environment variables.");
        }

        const token = jwt.sign(
            { id: verifiedUser.uuid, email: verifiedUser.email },
            jwtSecret,
            { expiresIn: "1h" }
        );
        // 5. Clean up the pending_users table so the old code can't be reused
        await DeletePendingUser.delete(email);

        const refreshToken = await SessionService.createRefreshSession(verifiedUser.uuid);

        return { verifiedUser, token, refreshToken };
    }
    
}

export class RefreshService {
    static async rotateAccessToken(refreshToken:string) {
        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing.');
        }

        const { userId, refreshToken: newRefreshToken } =
            await SessionService.rotateRefreshToken(refreshToken);
        const user = await GetProfileRepository.getProfile(userId);
        if (!user) {
            throw new Error('User not found.');
        }

        const newAccessToken = jwt.sign(
            { id: user.uuid, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        return { newAccessToken, newRefreshToken };
    }
}

export class LogInService {
    static async logIn(email:string,password:string) {
        if (!process.env.JWT_SECRET) {
            throw new Error('JWT_SECRET is missing.');
        }

        const user = await LogInRepository.findByEmail(email);
        if (!user) {
            throw new Error('Invalid email or password');
        }

        const passwordResult = await verifyPassword(password, user.password);
        if (!passwordResult.valid) {
            throw new Error('Invalid email or password');
        }

        // Upgrade legacy bcrypt hashes after a successful login.
        if (passwordResult.needsRehash) {
            await UpdatePasswordRepository.updatePassword(
                user.uuid,
                await hashPassword(password),
            );
        }

        const { password: _password, ...safeUser } = user;
        const jwtSecret = process.env.JWT_SECRET;
        const token = jwt.sign(
            { id: user.uuid, email: user.email },
            jwtSecret,
            { expiresIn: '1h' }
        );
        const refreshToken = await SessionService.createRefreshSession(user.uuid);

        return {
            user: safeUser,
            token,
            refreshToken,
        };
    }

    static async logOut(refreshToken?: string){
        if (refreshToken) {
            await SessionService.revokeRefreshToken(refreshToken);
        }
    }

    static async getProfile(userId:string){
    const user = await GetProfileRepository.getProfile(userId);
    if (!user) {
        throw new Error("User not found");
    }
    const { password: _password, ...safeUser } = user;
    return safeUser;
}
static async updateName(userId:string,newName:string){
    const user = await UpdateNameRepository.updateName(userId,newName);
    if (!user) {
        throw new Error("User not found");
    }
    const { password: _password, ...safeUser } = user;
    return safeUser;
}
static async updatePassword(userId:string,currentPassword:string,newPassword:string) {
    const user = await GetProfileRepository.getProfile(userId);
    if (!user) {
        throw new Error(" User Not Found");
    }
    const passwordResult = await verifyPassword(
        currentPassword,
        user.password
    );
    if (!passwordResult.valid) {
        throw new Error("Current Password doesn't match");
    }
    const hashedPassword = await hashPassword(newPassword);
    await UpdatePasswordRepository.updatePassword(userId,hashedPassword)
}
}
