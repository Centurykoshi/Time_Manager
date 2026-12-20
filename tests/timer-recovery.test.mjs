import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePendingSession, enqueueSession, forgetSession, pendingSessions } from '../lib/timer-outbox.ts';
import { writeStudySession } from '../lib/study-session-write.ts';

class StorageStub {
  #data = new Map();
  get length() { return this.#data.size; }
  key(i) { return [...this.#data.keys()][i] ?? null; }
  getItem(k) { return this.#data.get(k) ?? null; }
  setItem(k,v) { this.#data.set(k,v); }
  removeItem(k) { this.#data.delete(k); }
}

test('offline drafts keep original minute count, dates, timezone and owner across retries', () => {
  const storage = new StorageStub();
  const first = makePendingSession('owner-a','end-1234',610,Date.now(),'Asia/Kolkata');
  const second = makePendingSession('owner-a','end-1234',901,Date.now()+9999,'UTC');
  assert.equal(first.durationMinutes, 10);
  enqueueSession(storage, first); enqueueSession(storage, second);
  assert.deepEqual(pendingSessions(storage,'owner-a'), [first]);
  assert.deepEqual(pendingSessions(storage,'owner-b'), []);
  forgetSession(storage,first);
  assert.deepEqual(pendingSessions(storage,'owner-a'), []);
});
test('if storage is disabled, a draft can still be retried while the app is open', () => {
  const first = makePendingSession('incognito','run-1',60,Date.now(),'UTC');
  enqueueSession(null,first);
  assert.deepEqual(pendingSessions(null,first.userId),[first]);
  forgetSession(null,first);
  assert.equal(pendingSessions(null,first.userId).length,0);
});

// Test the mutation through the same transaction interface Prisma supplies.
// This is a rollback/idempotency contract test, not a substitute for a real
// PostgreSQL concurrency test.
function fakeDatabase() {
  const days = {}, weeks = {}, sessions = {};
  let committed = { days, weeks, sessions };
  let fail = false;
  return {
    state: () => committed,
    failNextWeeklyWrite: () => { fail = true; },
    async $transaction(fn) {
      const draft = structuredClone(committed);
      const counter = (bucket, keyName) => ({
        upsert: async ({create,update}) => {
          if (bucket === 'weeks' && fail) { fail = false; throw new Error('write failed'); }
          const key = create.userId + create[keyName];
          const old = draft[bucket][key];
          if (!old) return draft[bucket][key] = {...create};
          for (const [name,val] of Object.entries(update)) {
            old[name] = val && typeof val === 'object' && 'increment' in val ? old[name]+val.increment : val;
          }
          return old;
        }
      });
      const result = await fn({
        studySession: {
          async createMany({data,skipDuplicates}) {
            assert.equal(skipDuplicates,true);
            if (draft.sessions[data.id]) return {count:0};
            draft.sessions[data.id] = {...data};
            return {count:1};
          },
          async findUniqueOrThrow({where}) { return draft.sessions[where.id]; },
          async create({data}) { const id = 'auto'+Object.keys(draft.sessions).length; return draft.sessions[id] = {...data,id}; }
        },
        todoItem: { groupBy:async()=>[{isDone:true,_count:{_all:1}},{isDone:false,_count:{_all:3}}] },
        dailyStudySummary:counter('days','day'),weeklyStudySummary:counter('weeks','weekStart'),
      });
      committed = draft; return result;
    }
  };
}
const date = new Date('2026-01-12T12:00:00Z');
const sample = { userId:'u', clientSessionId:'end-9', durationMinutes: 10, source:'TIMER',
  startedAt:date, endedAt:new Date(+date+600000), day:date, weekStart:date, weekEnd:new Date(+date+6*86400000),
  subject:null, notes:null };
test('an interrupted summary write rolls back; a retry and lost-response replay only credit once', async () => {
  const db = fakeDatabase();
  db.failNextWeeklyWrite();
  await assert.rejects(writeStudySession(db,sample), /write failed/);
  assert.deepEqual(db.state(),{sessions:{},days:{},weeks:{}});
  const saved = await writeStudySession(db,sample);
  const replay = await writeStudySession(db,sample);
  assert.equal(replay.id,saved.id);
  assert.equal(Object.keys(db.state().sessions).length,1);
  const [day] = Object.values(db.state().days), [week]=Object.values(db.state().weeks);
  assert.equal(day.studiedMinutes,10); assert.equal(week.studiedMinutes,10);
  assert.equal(week.studyDays,1); assert.equal(day.todosPlanned,4); assert.equal(day.todosCompleted,1);
});
test('distinct sessions accrue; same-day sessions do not add a second study day; account IDs are isolated', async () => {
  const db = fakeDatabase();
  const a = await writeStudySession(db,sample);
  await writeStudySession(db,{...sample,clientSessionId:'end-10'});
  await writeStudySession(db,{...sample,clientSessionId:'end-11',day:new Date(+date+86400000)});
  const b = await writeStudySession(db,{...sample,userId:'u2'});
  assert.notEqual(a.id,b.id);
  const week = Object.values(db.state().weeks).find(x=>x.userId==='u');
  assert.equal(week.focusSessions,3); assert.equal(week.studiedMinutes,30); assert.equal(week.studyDays,2);
});
