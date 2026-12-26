-- AlterTable
ALTER TABLE "support_tickets" ADD COLUMN "user_last_read_at" TIMESTAMPTZ(6),
ADD COLUMN "admin_last_read_at" TIMESTAMPTZ(6);
