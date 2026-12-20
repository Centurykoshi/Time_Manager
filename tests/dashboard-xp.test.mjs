import assert from "node:assert/strict";
import { test } from "node:test";
import { dashboardXpSql } from "../lib/dashboard-xp-sql.ts";
import { getXpLevel, MAX_DAILY_XP, SESSION_MINUTES_PER_XP } from "../lib/xp.ts";

function parameterize(parts, ...values) {
  return { text: parts.reduce((query, part, i) => query + (i ? `$${i}` : "") + part, ""), values };
}
const fixtureUrl = process.env.TIME_MANAGER_XP_FIXTURE_PG;

test("lifetime XP query binds owner, timezone, and earning constants", () => {
  const args = ["owner-a", "Asia/Kolkata", SESSION_MINUTES_PER_XP, MAX_DAILY_XP];
  const query = dashboardXpSql(parameterize, ...args);
  assert.deepEqual(query.values, [args[1], args[0], args[1], args[2], args[0], args[3]]);
  assert.ok(!query.text.includes(args[0]) && !query.text.includes(args[1]));
});

test("PostgreSQL lifetime XP keeps old awards and caps signed sources by local day", {
  skip: !fixtureUrl && "Set TIME_MANAGER_XP_FIXTURE_PG to an isolated loopback database",
}, async () => {
  const url = new URL(fixtureUrl);
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(url.hostname), "Use a local fixture only");
  const { default: pg } = await import("pg");
  const client = new pg.Client({ connectionString: fixtureUrl });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query(`
      SET LOCAL TIME ZONE 'America/Los_Angeles';
      CREATE TEMP TABLE todo_items ("userId" text, "isDone" boolean, "xpEarned" int, "completedAt" timestamp);
      CREATE TEMP TABLE study_sessions ("userId" text, "durationMinutes" int, "startedAt" timestamp);
      INSERT INTO todo_items VALUES
        ('a',true,120,'2025-01-01 12:00'), ('a',true,120,'2025-01-02 12:00'),
        ('a',true,120,'2025-01-03 12:00'), ('a',true,120,'2025-01-04 12:00'),
        ('a',true,100,'2026-12-20 18:20'), ('a',true,70,'2026-12-20 18:40'),
        ('a',true,-20,'2026-12-20 18:41'), ('a',true,-8,'2026-12-22 01:00'),
        ('a',true,125,'2026-12-23 01:00'), ('a',false,130,'2026-12-24 01:00'),
        ('a',true,100,NULL), ('b',true,900,'2026-12-20 18:20');
      INSERT INTO study_sessions VALUES
        ('a',25,'2026-12-20 18:43'), ('a',9,'2026-12-20 18:45'),
        ('a',15,'2026-12-22 01:05'), ('a',25,'2026-12-22 20:00'),
        ('b',200,'2026-12-20 18:30');
    `);
    async function total(owner, zone) {
      const query = dashboardXpSql(parameterize, owner, zone, SESSION_MINUTES_PER_XP, MAX_DAILY_XP);
      return Number((await client.query(query)).rows[0].total_xp);
    }
    // Four old 120 days, 100 before local midnight, 52 after, a negative day worth zero,
    // then one capped day. UTC buckets the two midnight-side entries together instead.
    const actual = await total("a", "Asia/Kolkata");
    assert.equal(actual, 752);
    assert.equal(getXpLevel(actual).level, 2);
    assert.equal(getXpLevel(actual).xpIntoLevel, 252);
    assert.equal(await total("a", "UTC"), 720);
    assert.equal(await total("b", "Asia/Kolkata"), 140);
    assert.equal(await total("no-entries", "Asia/Kolkata"), 0);
  } finally {
    await client.query("ROLLBACK");
    await client.end();
  }
});
