import { pgTable, text, timestamp, integer, uuid, primaryKey,index,unique, numeric,uniqueIndex,check,boolean } from 'drizzle-orm/pg-core';
import { sql } from "drizzle-orm";

export const users = pgTable('users', {
  uuid: text('uuid').notNull().primaryKey(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  password: text('password').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
}, (table) => [
  unique('users_email_unique').on(table.email),
]);

export const blog = pgTable('blog', {
  uuid: text('uuid').notNull().primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  sector: text('sector').notNull(),
  rating: integer('rating').notNull(),
  deletedAt: timestamp('deleted_at'),
  tags: text('tags').array().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow(),
});

export const contacts = pgTable('contacts', {
  uuid: text('uuid').notNull().primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
});

export const blogLikesTable = pgTable('blog_likes', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id').references(() => users.uuid).notNull(),
  blogId: text('blog_id').references(() => blog.uuid).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => [
  unique('user_blog_unique').on(table.userId, table.blogId),
]);

export const pending_users = pgTable('pending_users', {
  uuid: text('uuid').primaryKey().notNull(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  password: text('password').notNull(),
  verificationCode: text('verificationCode').notNull(),
  expiresAt: text('expiresAt').notNull(),
  createdAt: timestamp('created_at', { mode: 'string' }).defaultNow(),
});

export const products = pgTable('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  price: numeric('price', { precision: 10, scale: 2 }).notNull(),
  stock: integer('stock').notNull(),
  imageUrl: text('image_url').notNull(),
  categoryId: uuid("category_id")
  .notNull()
  .references(() => categories.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const addresses = pgTable(
  'addresses',
  {
    id:  uuid('id').defaultRandom().primaryKey(),
    userId:text("user_id").notNull().references(() => users.uuid),
    recipientName: text('recipient_name').notNull(),
    phone:text('phone').notNull(),
    addressLine1:text('address_line1').notNull(),
    addressLine2: text('address_line2'),
    city: text('city').notNull(),
    postalCode: text('postal_code').notNull(),
    country: text('country').notNull(),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
   uniqueIndex('one_default_address_per_user')
  .on(table.userId)
  .where(sql`${table.isDefault} = true`)
  ],
);

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),

    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),

    userId: text("user_id")
      .notNull()
      .references(() => users.uuid),

    rating: integer("rating").notNull(),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    check("reviews_rating_check", sql`${table.rating} between 1 and 5`),

    // Allows one review per user per product
    unique("user_product_review_unique").on(
      table.userId,
      table.productId,
    ),
  ],
);

export const cart_items = pgTable('cart_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  cartId: uuid('cart_id')
    .notNull()
    .references(() => cart.id),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: integer('quantity').notNull(),
}, (table) => [
  unique('cart_product_unique').on(table.cartId, table.productId),
]);

export const categories = pgTable('categories',{
  id: uuid('id').defaultRandom().primaryKey(),
   name: text('name').notNull(),
})

export const favorites = pgTable(
  "favorites",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.uuid, { onDelete: "cascade" }),

    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    createdAt: timestamp("created_at")
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.userId, table.productId],
    }),

    index("favorites_product_id_idx").on(table.productId),
  ]
);

export const cart = pgTable('cart', {
  id: uuid('id').defaultRandom().primaryKey(),
  user_id: text('user_id')
    .notNull()
    .references(() => users.uuid),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [
  unique('cart_user_unique').on(table.user_id),
]);

export const orders = pgTable('orders', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.uuid),
  status: text('status').notNull(),
  total: numeric('total', { precision: 10, scale: 2 }).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  orderId: uuid('order_id')
    .notNull()
    .references(() => orders.id),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id),
  quantity: integer('quantity').notNull(),
  unitPrice: numeric('unit_price', { precision: 10, scale: 2 }).notNull(),
});
