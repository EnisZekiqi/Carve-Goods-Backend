import * as z from "zod";

export const productSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
    description: z.string().min(1).max(1000),
    price: z.number().min(0),
    stock: z.number().min(0),
    imageUrl: z.string().url(),
    categoryId: z.string().uuid(),
    createdAt: z.date(),
    updatedAt: z.date(),
});

export const priceSchema = z.object({
    minPrice: z.number().min(0).optional(),
    maxPrice: z.number().min(0).optional(),
}).refine(
    (data) => {
        if (data.minPrice !== undefined && data.maxPrice !== undefined) {
            return data.minPrice <= data.maxPrice;
        }
        return true;
    }
)