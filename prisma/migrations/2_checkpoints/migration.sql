-- AlterTable
ALTER TABLE "Scene" ADD COLUMN     "isCheckpoint" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "GameCheckpoint" (
    "id" TEXT NOT NULL,
    "gameSessionId" TEXT NOT NULL,
    "characterId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sceneId" TEXT NOT NULL,
    "engineState" JSONB NOT NULL,
    "level" INTEGER NOT NULL,
    "xp" INTEGER NOT NULL,
    "maxHp" INTEGER NOT NULL,
    "currentHp" INTEGER NOT NULL,
    "tempHp" INTEGER NOT NULL,
    "hitDiceSpent" INTEGER NOT NULL,
    "deathSaveSuccesses" INTEGER NOT NULL,
    "deathSaveFailures" INTEGER NOT NULL,
    "exhaustion" INTEGER NOT NULL,
    "heroicInspiration" BOOLEAN NOT NULL,
    "cp" INTEGER NOT NULL,
    "sp" INTEGER NOT NULL,
    "ep" INTEGER NOT NULL,
    "gp" INTEGER NOT NULL,
    "pp" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameCheckpoint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckpointItem" (
    "id" TEXT NOT NULL,
    "checkpointId" TEXT NOT NULL,
    "itemId" TEXT,
    "customName" TEXT,
    "quantity" INTEGER NOT NULL,
    "equipped" BOOLEAN NOT NULL,
    "attuned" BOOLEAN NOT NULL,
    "slot" TEXT,
    "notes" TEXT,

    CONSTRAINT "CheckpointItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckpointSpellSlot" (
    "id" TEXT NOT NULL,
    "checkpointId" TEXT NOT NULL,
    "slotLevel" INTEGER NOT NULL,
    "max" INTEGER NOT NULL,
    "used" INTEGER NOT NULL,
    "isPact" BOOLEAN NOT NULL,

    CONSTRAINT "CheckpointSpellSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckpointCondition" (
    "id" TEXT NOT NULL,
    "checkpointId" TEXT NOT NULL,
    "condition" TEXT NOT NULL,
    "source" TEXT,
    "expiresAt" TEXT,

    CONSTRAINT "CheckpointCondition_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckpointQuest" (
    "id" TEXT NOT NULL,
    "checkpointId" TEXT NOT NULL,
    "questId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "completedObjectives" JSONB,

    CONSTRAINT "CheckpointQuest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckpointRelation" (
    "id" TEXT NOT NULL,
    "checkpointId" TEXT NOT NULL,
    "npcId" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "attitude" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "CheckpointRelation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GameCheckpoint_gameSessionId_createdAt_idx" ON "GameCheckpoint"("gameSessionId", "createdAt");

-- CreateIndex
CREATE INDEX "CheckpointItem_checkpointId_idx" ON "CheckpointItem"("checkpointId");

-- CreateIndex
CREATE INDEX "CheckpointSpellSlot_checkpointId_idx" ON "CheckpointSpellSlot"("checkpointId");

-- CreateIndex
CREATE INDEX "CheckpointCondition_checkpointId_idx" ON "CheckpointCondition"("checkpointId");

-- CreateIndex
CREATE INDEX "CheckpointQuest_checkpointId_idx" ON "CheckpointQuest"("checkpointId");

-- CreateIndex
CREATE INDEX "CheckpointRelation_checkpointId_idx" ON "CheckpointRelation"("checkpointId");

-- AddForeignKey
ALTER TABLE "GameCheckpoint" ADD CONSTRAINT "GameCheckpoint_gameSessionId_fkey" FOREIGN KEY ("gameSessionId") REFERENCES "GameSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckpointItem" ADD CONSTRAINT "CheckpointItem_checkpointId_fkey" FOREIGN KEY ("checkpointId") REFERENCES "GameCheckpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckpointSpellSlot" ADD CONSTRAINT "CheckpointSpellSlot_checkpointId_fkey" FOREIGN KEY ("checkpointId") REFERENCES "GameCheckpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckpointCondition" ADD CONSTRAINT "CheckpointCondition_checkpointId_fkey" FOREIGN KEY ("checkpointId") REFERENCES "GameCheckpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckpointQuest" ADD CONSTRAINT "CheckpointQuest_checkpointId_fkey" FOREIGN KEY ("checkpointId") REFERENCES "GameCheckpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckpointRelation" ADD CONSTRAINT "CheckpointRelation_checkpointId_fkey" FOREIGN KEY ("checkpointId") REFERENCES "GameCheckpoint"("id") ON DELETE CASCADE ON UPDATE CASCADE;

