CREATE TABLE "pending_users" (
	"uuid" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"password" text NOT NULL,
	"verificationCode" text NOT NULL,
	"created_at" timestamp DEFAULT now()
);
