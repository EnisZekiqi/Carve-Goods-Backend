import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './schema';

export const refreshSessions = pgTable('refresh_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.uuid, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  familyId: uuid('family_id').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  revokedAt: timestamp('revoked_at'),
  replacedBy: uuid('replaced_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
}, (table) => [
  index('refresh_sessions_user_id_idx').on(table.userId),
  index('refresh_sessions_family_id_idx').on(table.familyId),
]);
