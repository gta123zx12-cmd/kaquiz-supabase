-- Fixed-window rate limiting stored in Postgres so limits hold across
-- serverless instances. Only the postgres/Prisma server role may access it.
CREATE TABLE "public"."rate_limits" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rate_limits_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "rate_limits_resetAt_idx" ON "public"."rate_limits"("resetAt");

ALTER TABLE "public"."rate_limits" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE "public"."rate_limits" FROM anon, authenticated;
