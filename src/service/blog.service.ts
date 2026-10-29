import { BlogsRepository } from "../repository/blogs";
interface GetItemsParams {
  page: number;
  limit: number;
  search: string;
  sector: string;
  userId:string
}

export class BlogService {
    static async createBlog(name: string, description: string, sector: string,rating:number) {
        if (name.toLowerCase() === 'admin') {
            throw new Error("Invalid Blog Name");
        }
        const newBlog = await BlogsRepository.insert(name,description,sector,rating)
        return newBlog
    }
    static async getBlogs() {
        return await BlogsRepository.getAll()
    }

    static async getPaginateBlog({page,limit,search,sector,userId}:GetItemsParams) {
        const offset = (page - 1 )*limit
        const cleanSearch = search.trim()

        const [blogs,totalBlogs] = await Promise.all([
            BlogsRepository.findMany({limit,offset,search:cleanSearch,sector,userId}),
            BlogsRepository.count({search:cleanSearch,sector})
        ])

        return {
            blogs,totalBlogs
        }
    }

    static async handleRatingToggle(blogId:string,userId:string, action:'increment'|'decrement'){
        if(action === 'increment'){
            return await BlogsRepository.incrementRating(blogId, userId)
        }else{
            return await BlogsRepository.decrementRating(blogId, userId)
        }
    }

    static async getBlogDetails(id:string) {
       const rows = await BlogsRepository.getID(id);
        return rows[0] || null;
    }

    static async deleteBlogs(id:string) {
        return await BlogsRepository.deleteBlog(id)
    }
   static async updateBlog(id: string, updateData: { name: string; description: string; sector: string; rating: number }) {
    const updatedBlog = await BlogsRepository.update(id, updateData);
    return updatedBlog;
}
}
