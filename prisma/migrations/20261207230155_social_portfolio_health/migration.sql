-- CreateTable
CREATE TABLE "SocialDaily" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "followers" INTEGER,
    "newFollowers" INTEGER,
    "views" INTEGER,
    "reach" INTEGER,
    "profileViews" INTEGER,
    "likes" INTEGER,
    "comments" INTEGER,
    "shares" INTEGER,
    "engagements" INTEGER,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "SocialPost" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "platform" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT,
    "postedDay" TEXT,
    "views" INTEGER NOT NULL DEFAULT 0,
    "likes" INTEGER NOT NULL DEFAULT 0,
    "comments" INTEGER NOT NULL DEFAULT 0,
    "shares" INTEGER NOT NULL DEFAULT 0,
    "saves" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Holding" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "symbol" TEXT NOT NULL,
    "name" TEXT,
    "quantity" REAL NOT NULL,
    "avgPrice" REAL NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "PortfolioSnapshot" (
    "day" TEXT NOT NULL PRIMARY KEY,
    "valueEur" REAL NOT NULL,
    "costEur" REAL NOT NULL
);

-- CreateTable
CREATE TABLE "HealthMetric" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "day" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "value" REAL NOT NULL,
    "unit" TEXT,
    "source" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "SocialDaily_platform_day_key" ON "SocialDaily"("platform", "day");

-- CreateIndex
CREATE UNIQUE INDEX "SocialPost_platform_key_key" ON "SocialPost"("platform", "key");

-- CreateIndex
CREATE INDEX "HealthMetric_metric_day_idx" ON "HealthMetric"("metric", "day");

-- CreateIndex
CREATE UNIQUE INDEX "HealthMetric_day_metric_key" ON "HealthMetric"("day", "metric");
