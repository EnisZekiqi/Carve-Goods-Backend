import express, { Application} from 'express';
import { Request, Response, NextFunction } from "express";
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
import helmet from 'helmet';
import { errorHandler } from './utils/errorHandles';

const csrfTrustedOrigins = new Set(
  (
    process.env.CSRF_TRUSTED_ORIGINS ||
    process.env.CORS_ORIGINS ||
    "http://localhost:3000"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function verifyTrustedOrigin(
  req: Request,
  res: Response,
  next: NextFunction
) {
  // GET, HEAD, and OPTIONS do not normally change server state.
  if (!unsafeMethods.has(req.method)) {
    return next();
  }

  const origin = req.get("origin");

  // Reject state-changing requests without an Origin header.
  if (!origin || !csrfTrustedOrigins.has(origin)) {
    return res.status(403).json({
      message: "Forbidden: invalid request origin",
    });
  }

  next();
}

const app: Application = express();
const PORT = process.env.PORT || 5454;


app.use(express.json());
app.use(cookieParser())
app.use(helmet());
app.use(cors({
  origin: (origin:any, callback:any) => {
    // Allow tools such as curl or server-to-server requests if desired.
    if (!origin) {
      return callback(null, true);
    }

    if (csrfTrustedOrigins.has(origin)) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed by CORS"));
  },
  credentials: true,
}));




// Set this only when the deployment has a trusted reverse proxy.
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}
app.use(verifyTrustedOrigin);
app.use(apiLimiter)

app.use('/api',blogRouter);
app.use('/api/pending_user', pendingUser);
app.use('/api/admin', adminRouter);
app.use('/api/products',productsRouter)
app.use('/api/address',addressRouter)

app.use((req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
