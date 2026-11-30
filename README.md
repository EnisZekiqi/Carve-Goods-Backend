# Carve Goods API

REST API for [Carve Goods](https://github.com/EnisZekiqi/Carve-Goods), an e-commerce app. It covers authentication with email OTP, product queries with search, filters, and pagination, favorites, cart, and admin product management.

## Features

- **Authentication:** Argon2 password hashing, email OTP as a second step, short-lived access tokens, and refresh tokens that are rotated automatically when the client gets a 401
- **Authorization:** role-based middleware separating users and admins
- **Rate limiting:** IP-based, to slow down abuse of auth endpoints
- **Product queries:** server-side pagination, case-insensitive search (`ILIKE`), category filter, min/max price, and sorting by name or price
- **Favorites and cart** per user
- **Admin endpoints:** create, update, and delete products, and list members
- **Validation:** Zod schemas on request data

## Architecture

Route → Controller → Service → Repository, with Drizzle ORM handling all database access.

```
src/
  routes/
  controllers/
  services/
  repositories/
  middleware/
  db/            # Drizzle schema and migrations
  [adjust to your real folders]
```

## Tech stack

Node.js · Express.js · [TypeScript] · PostgreSQL · Drizzle ORM · Argon2 · Zod · [Socket.io, only if you actually use it here] · [email library]

## Getting started

Requires Node.js [18+] and a PostgreSQL database.

```bash
git clone https://github.com/eniszekiqi/[CARVEGOODS-BACKEND-REPO].git
cd [CARVEGOODS-BACKEND-REPO]
npm install
cp .env.example .env     # then fill in the values
npx drizzle-kit [push | migrate]   # [use your real command]
npm run dev
```

## Main endpoints

| Method | Endpoint            | Description                        | Access |
| ------ | ------------------- | ---------------------------------- | ------ |
| POST   | `/auth/login`       | [Log in, send OTP]                 | Public |
| POST   | `/auth/verify-otp`  | [Verify code]                      | Public |
| GET    | `/products`         | [Search, filter, sort, paginate]   | User   |
| POST   | `/products`         | [Create product]                   | Admin  |

## Author

Enis Zekiqi · [Portfolio](https://eniszekiqidev.netlify.app/) · [GitHub](https://github.com/eniszekiqi) · enis_zekiqi@hotmail.com