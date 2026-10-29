import express, { Application} from 'express';
import 'dotenv/config';
import { blogRouter } from './routes/blog.routes';
import cookieParser from 'cookie-parser';
// @ts-ignore: no declaration file for module 'cors'
import cors from 'cors';
import { pendingUser } from './routes/pendingUsers.routes';
import { productsRouter } from './routes/products.route';
import {addressRouter} from './routes/address.route';
import { adminRouter } from './routes/admin.route';
import { apiLimiter } from './middleware/rateLimit';
const app: Application = express();
const PORT = process.env.PORT || 5454;


app.use(express.json());
app.use(cookieParser())
app.use(cors({
  origin: "http://localhost:3000", 
  credentials: true,                
}));




// Set this only when the deployment has a trusted reverse proxy.
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

app.use(apiLimiter)

app.use('/api',blogRouter);
app.use('/api/pending_user', pendingUser);
app.use('/api/admin', adminRouter);
app.use('/api/products',productsRouter)
app.use('/api/address',addressRouter)
app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
