import { BlogService } from "../service/blog.service";
import { NextFunction, Request,Response } from "express";

export class BlogController {
    static async createBlog(req:Request,res:Response):Promise<void> {
        try {
            const { name, description,sector,rating }: { name: string, description: string, sector: string,rating:number } = req.body;
            if (!name || !description || !sector) {
                res.status(400).json({error:'Missing required fields'})
                return
            }
            const blog = await BlogService.createBlog(name, description, sector, rating);
            res.status(201).json({ message: 'Blog created', data: blog });
        } catch (error) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    static async getAllBlogs(req:Request,res:Response) {
        try {
            const blog = await BlogService.getBlogs()
            res.status(200).json(blog)
        } catch (error) {
            res.status(500).json({error:'Internal server error'})
        }
    }
    
    static async getBlogs(req:Request,res:Response,next:NextFunction) {
        try {
            const page = parseInt(req.query.page as string,10) || 1 
            const limit = parseInt(req.query.limit as string, 10) || 10;
            const search = (req.query.search as string) || '';
            const sector = (req.query.category as string) || '';
            const userId = req.user?.id;
            if (!userId) {
                res.status(401).json({ message: "Unauthorized" });
                return;
            }

            const result = await BlogService.getPaginateBlog({
                page,
                limit,
                search,
                sector,
                userId
            })

            return res.status(200).json({
                success:true,
                data:result.blogs,
                pagination:{
                    page,
                    limit,
                    totalBlogs:result.totalBlogs,
                    totalPages:Math.ceil(result.totalBlogs / limit),
                }
            })

        } catch (error) {
            next(error)
        }
    }

    static async getBlogID(req:Request,res:Response) {
        try {
            const {id} = req.params

            if (!id || typeof id !== 'string') {
                return res.status(400).json({error:"Missing ID"})
            }
          const blogData =  await BlogService.getBlogDetails(id)
            return res.status(200).json(blogData);
        } catch (error) {
            res.status(500).json({error:'Internal server error '})
        }
    }

    static async deleteBlog(req:Request,res:Response) {
          try {
            const { id } = req.params;

            if (!id || typeof id !== 'string') {
            return res.status(400).json({ error: "Missing ID" });
            }

            await BlogService.deleteBlogs(id);

            return res.status(200).json({ success: true });
        } catch (error) {
            return res.status(500).json({ message: "Internal Server Error" });
        }
    }

    static async toggleRating(req:Request,res:Response){
        const blogId = String(req.params.id)
        const userId = req.user?.id
        const {action}= req.body
        try {
       if (!userId) {
            res.status(401).json({ message: "Unauthorized" });
            return;
       }
       const result = await BlogService.handleRatingToggle(blogId,userId,action)
       return res.status(200).json(result)
       } catch (error) {
        return res.status(500).json({message:"Rating toggle failed "})
       }
    }

    static async editBlog(req:Request,res:Response):Promise<void> {
       try {
             const {id} = req.params
             if (!id || typeof id !== 'string') {
                 res.status(404).json({message:'Blog not Found'})
                 return
             }
            const { name, description,sector,rating }: { name: string, description: string, sector: string,rating:number } = req.body;
            if (!name || !description || !sector) {
                res.status(400).json({error:'Missing required fields'})
                return
            }
            const updatedBlog = await BlogService.updateBlog(id, { name, description, sector, rating });
            if (!updatedBlog) {
            res.status(404).json({ error: 'Blog not found to update' });
            return;
        }
            res.status(201).json({ message: 'Blog updated', data: updatedBlog });
        } catch (error) {
            res.status(500).json({ error: 'Internal server error' });
        }
    }

    
}
