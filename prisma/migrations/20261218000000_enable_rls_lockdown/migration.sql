-- KaQuiz uses server-side Prisma connections (postgres role) only.
-- The Supabase Data API exposes the public schema to anon/authenticated,
-- so every app table must deny direct client access.
ALTER TABLE "public"."users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."quizzes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."questions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."answers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."game_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."players" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."player_answers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "public"."_prisma_migrations" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE
  "public"."users",
  "public"."quizzes",
  "public"."questions",
  "public"."answers",
  "public"."game_sessions",
  "public"."players",
  "public"."player_answers",
  "public"."_prisma_migrations"
FROM anon, authenticated;
