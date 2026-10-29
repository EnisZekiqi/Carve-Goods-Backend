import { NextFunction, Request,Response } from "express";
import { AddressService } from "../service/address.service";
export class AddressController {
    static async addAddress(req: Request, res: Response) {
        const userId = req.user?.id;
        const { recipientName, phone, addressLine1, addressLine2, city,postalCode, country,isDefault  } = req.body;
         try{
        if(!userId){
        res.status(401).json({message:"Unauthorized"})
         return
        }
        if(!recipientName || !phone || !addressLine1 || !city || !postalCode || !country){
            res.status(400).json({message:"Missing fields required"})
            return
        }
        const address = await AddressService.addAddress(userId,recipientName,phone,addressLine1,addressLine2,city,postalCode,country,isDefault)
        res.status(201).json({message:"Address added successfully!",address})
    }catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
    }
    static async getAddress(req: Request, res: Response) {
         const userId = req.user?.id;
          try{
        if(!userId){
        res.status(401).json({message:"Unauthorized"})
         return
        }
        const address = await AddressService.getAddress(userId)
        res.status(200).json({message:"Success!",address})
    }catch (error) {
        res.status(500).json({message:"Internal server error"})
    }
    }
    static async updateAddress(req: Request, res: Response) {
        const userId = req.user?.id;
        const { id: addressId } = req.params;

        const { recipientName, phone, addressLine1, addressLine2, city, postalCode, country, isDefault } = req.body;
        try{
         if (typeof addressId !== "string" || !addressId) {
        return res.status(400).json({
            message: "Valid address ID is required",
        });
}
        if(!userId){
        res.status(401).json({message:"Unauthorized"})
         return
        }
         const hasUpdate = [
            recipientName,
            phone,
            addressLine1,
            addressLine2,
            city,
            postalCode,
            country,
            isDefault,
            ].some(value => value !== undefined);

            if (!hasUpdate) {
            return res.status(400).json({
                message: "At least one field is required",
            });
            }
         const updatedAddress = await AddressService.updateAddress(addressId,userId,recipientName, phone, addressLine1, addressLine2, city, postalCode, country, isDefault)
         res.status(200).json({message:"Address updated successfully!",updatedAddress})
        }catch(error){
            res.status(500).json({message:"Internal server error"})
        }
    }
}