-- AlterTable
ALTER TABLE "Setup" ADD COLUMN "checklist" TEXT;

-- CreateTable
CREATE TABLE "RecurringTask" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "rule" TEXT NOT NULL,
    "startDay" TEXT NOT NULL,
    "lastDay" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "isPriority" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "doneAt" DATETIME,
    "carriedFromDay" TEXT,
    "timesCarried" INTEGER NOT NULL DEFAULT 0,
    "keyResultId" TEXT,
    "projectId" TEXT,
    "recurringId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Task_keyResultId_fkey" FOREIGN KEY ("keyResultId") REFERENCES "KeyResult" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Task_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Task_recurringId_fkey" FOREIGN KEY ("recurringId") REFERENCES "RecurringTask" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Task" ("carriedFromDay", "createdAt", "day", "done", "doneAt", "id", "isPriority", "keyResultId", "projectId", "sortOrder", "timesCarried", "title") SELECT "carriedFromDay", "createdAt", "day", "done", "doneAt", "id", "isPriority", "keyResultId", "projectId", "sortOrder", "timesCarried", "title" FROM "Task";
DROP TABLE "Task";
ALTER TABLE "new_Task" RENAME TO "Task";
CREATE INDEX "Task_day_idx" ON "Task"("day");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

