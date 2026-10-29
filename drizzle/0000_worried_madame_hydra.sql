CREATE TABLE "blog" (
	"uuid" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text NOT NULL,
	"sector" text NOT NULL,
	"rating" integer NOT NULL,
	"created_at" timestamp DEFAULT now()
);
