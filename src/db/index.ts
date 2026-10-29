import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema'; 
import { refreshSessions } from './sessionSchema';
import 'dotenv/config';              

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL is missing. Check your .env file!');
}

// Create the connection pool
const pool = new pg.Pool({ 
  connectionString,
});

// Initialize Drizzle with your schema
export const db = drizzle(pool, { schema: { ...schema, refreshSessions } });
