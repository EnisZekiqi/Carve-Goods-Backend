import { pgTable, serial, text, integer, timestamp, unique } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"



export const doctors = pgTable("doctors", {
	id: serial().primaryKey().notNull(),
	name: text().notNull(),
	specialty: text().notNull(),
	clinicId: integer("clinic_id"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});

export const users = pgTable("users", {
	uuid: text().primaryKey().notNull(),
	email: text().notNull(),
	name: text().notNull(),
	password: text().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
}, (table) => [
	unique("users_email_unique").on(table.email),
]);

export const blog = pgTable("blog", {
	uuid: text().primaryKey().notNull(),
	name: text().notNull(),
	description: text().notNull(),
	sector: text().notNull(),
	rating: integer().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow(),
});
