-- CreateEnum
CREATE TYPE "WeekStatus" AS ENUM ('active', 'distributing', 'completed');

-- CreateTable
CREATE TABLE "players" (
    "id" CHAR(26) NOT NULL,
    "username" TEXT NOT NULL,
    "country" CHAR(2) NOT NULL,
    "avatar_seed" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "players_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wallets" (
    "player_id" CHAR(26) NOT NULL,
    "balance" BIGINT NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "wallets_pkey" PRIMARY KEY ("player_id")
);

-- CreateTable
CREATE TABLE "weeks" (
    "id" TEXT NOT NULL,
    "status" "WeekStatus" NOT NULL DEFAULT 'active',
    "pool_total" BIGINT NOT NULL DEFAULT 0,
    "distributed_at" TIMESTAMP(3),

    CONSTRAINT "weeks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_distributions" (
    "id" SERIAL NOT NULL,
    "week_id" TEXT NOT NULL,
    "player_id" CHAR(26) NOT NULL,
    "rank" INTEGER NOT NULL,
    "amount" BIGINT NOT NULL,

    CONSTRAINT "reward_distributions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "players_username_key" ON "players"("username");

-- CreateIndex
CREATE UNIQUE INDEX "reward_distributions_week_id_player_id_key" ON "reward_distributions"("week_id", "player_id");

-- AddForeignKey
ALTER TABLE "wallets" ADD CONSTRAINT "wallets_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_distributions" ADD CONSTRAINT "reward_distributions_week_id_fkey" FOREIGN KEY ("week_id") REFERENCES "weeks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_distributions" ADD CONSTRAINT "reward_distributions_player_id_fkey" FOREIGN KEY ("player_id") REFERENCES "players"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
