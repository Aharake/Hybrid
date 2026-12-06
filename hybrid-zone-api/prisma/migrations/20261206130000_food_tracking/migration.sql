-- Food tracking: food log, water, body weight, saved foods.
CREATE TABLE "food_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "meal" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "amount" TEXT NOT NULL,
    "grams" DOUBLE PRECISION,
    "kcal" DOUBLE PRECISION NOT NULL,
    "protein" DOUBLE PRECISION NOT NULL,
    "carbs" DOUBLE PRECISION NOT NULL,
    "fat" DOUBLE PRECISION NOT NULL,
    "source" TEXT,
    "sourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "food_log_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "food_log_userId_day_idx" ON "food_log"("userId", "day");
ALTER TABLE "food_log" ADD CONSTRAINT "food_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "water_log" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "ml" INTEGER NOT NULL,
    CONSTRAINT "water_log_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "water_log_userId_day_key" ON "water_log"("userId", "day");
ALTER TABLE "water_log" ADD CONSTRAINT "water_log_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "body_weight" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "kg" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "body_weight_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "body_weight_userId_day_key" ON "body_weight"("userId", "day");
ALTER TABLE "body_weight" ADD CONSTRAINT "body_weight_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "saved_food" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "food" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "saved_food_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "saved_food_userId_kind_key_key" ON "saved_food"("userId", "kind", "key");
ALTER TABLE "saved_food" ADD CONSTRAINT "saved_food_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
