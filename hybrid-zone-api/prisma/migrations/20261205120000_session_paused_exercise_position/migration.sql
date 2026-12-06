-- AlterTable: both columns have defaults, so existing rows stay valid.
ALTER TABLE "training_session" ADD COLUMN "paused" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "exercise" ADD COLUMN "position" INTEGER NOT NULL DEFAULT 0;
