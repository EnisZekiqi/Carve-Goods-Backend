import { pgTable, text, timestamp, integer, uuid, primaryKey,index,unique, numeric,uniqueIndex,check,boolean } from 'drizzle-orm/pg-core';

export const admin = pgTable('admin',{
uuid: uuid('uuid').notNull().primaryKey(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  password: text('password').notNull(),
  role:text('role').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
   updatedAt: timestamp('updated_at', {
    withTimezone: true,
  }).defaultNow().notNull(),
  passwordUpdatedAt: timestamp('password_updated_at', {
    withTimezone: true,
  }),
})

export const adminVerification = pgTable('admin_verification', {
  id: uuid('id').defaultRandom().primaryKey(),
  adminUuid: uuid('admin_uuid')
  .notNull()
  .references(() => admin.uuid, { onDelete: 'cascade' }),
  codeHash: text('code_hash').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  consumedAt: timestamp('consumed_at', { withTimezone: true }),
  attempts: integer('attempts').default(0).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
});