import {AddressRepository} from "../repository/address.repository";
export class AddressService {
    static async addAddress (userId: string, recipientName: string, phone: string, addressLine1: string, addressLine2: string, city: string, postalCode: string, country: string, isDefault: boolean) {
        const result = await AddressRepository.insertAddress(userId, recipientName, phone, addressLine1, addressLine2, city, postalCode, country, isDefault);
        return result;
    }
    static async getAddress(userId:string){
    const result = await AddressRepository.getAddress(userId);
    return result;
    }
    static async updateAddress(addressId: string, userId: string, recipientName?: string, phone?: string, addressLine1?: string, addressLine2?: string, city?: string, postalCode?: string, country?: string, isDefault?: boolean) {
        const result = await AddressRepository.updateAddress(addressId, userId, recipientName, phone, addressLine1, addressLine2, city, postalCode, country, isDefault);
        return result;
    }
}