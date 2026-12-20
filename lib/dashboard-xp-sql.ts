// Keep the exact lifetime query testable against an isolated PostgreSQL fixture.
// The tag binds the owner, IANA time zone, and earning constants as parameters.
export function dashboardXpSql<Query>(
  sql: (parts: TemplateStringsArray, ...values: Array<string | number>) => Query,
  ownerId: string,
  timeZone: string,
  sessionMinutesPerXp: number,
  dailyCap: number,
) {
  return sql`
    WITH task_xp AS (
      SELECT (("completedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::date AS day,
             SUM("xpEarned") AS xp
      FROM "todo_items"
      WHERE "userId" = ${ownerId} AND "isDone" = true AND "xpEarned" <> 0
        AND "completedAt" IS NOT NULL
      GROUP BY 1
    ),
    session_xp AS (
      SELECT (("startedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::date AS day,
             SUM(FLOOR("durationMinutes" / ${sessionMinutesPerXp}::numeric)::int) AS xp
      FROM "study_sessions"
      WHERE "userId" = ${ownerId} AND "durationMinutes" > 0
      GROUP BY 1
    ),
    merged AS (
      SELECT day, SUM(xp) AS day_xp
      FROM (
        SELECT day, xp FROM task_xp
        UNION ALL
        SELECT day, xp FROM session_xp
      ) AS daily
      GROUP BY day
    )
    SELECT COALESCE(SUM(LEAST(${dailyCap}, GREATEST(0, day_xp))), 0)::bigint AS total_xp
    FROM merged
  `;
}
