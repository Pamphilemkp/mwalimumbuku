import { describe, it, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, buildChain } from "./helpers/chain.mts";
import { allActivities, allStories } from "../../lib/learning/content/index.ts";
import { buildSeedSql } from "../../scripts/generate-learning-seed.mts";

// The learning center on the WHOLE migration history: what each role can read and do, server-side grading,
// stars awarded once, the review workflow, preferences and story progress. Nothing here trusts the browser.
const here = dirname(fileURLToPath(import.meta.url));

const U = {
  student: "00000000-0000-4000-8000-000000000001",
  student2: "00000000-0000-4000-8000-000000000002",
  parent: "00000000-0000-4000-8000-000000000003",
  stranger: "00000000-0000-4000-8000-000000000004",
  teacher: "00000000-0000-4000-8000-000000000005",
  teacher2: "00000000-0000-4000-8000-000000000006",
  admin: "00000000-0000-4000-8000-000000000007",
};

let db: PGlite;
const rows = async (sql: string) => (await db.query(sql)).rows as Record<string, any>[];
const one = async (sql: string) => (await rows(sql))[0];
const key = async (externalKey: string) => (await one(`select a.id, a.kind, k.answer from public.lc_activities a join public.lc_activity_keys k on k.activity_id = a.id where a.external_key = '${externalKey}'`));
const submit = (as: string, id: string, answer: unknown) =>
  asUser(db, as, async () => (await one(`select public.lc_submit_answer('${id}', '${JSON.stringify(answer)}'::jsonb) as r`)).r as Record<string, any>);
const fails = async (run: () => Promise<unknown>, pattern: RegExp) => {
  try { await run(); } catch (error) { assert.match(String(error), pattern); return; }
  throw new Error(`expected an error matching ${pattern}`);
};

describe("learning center database", { timeout: 300000 }, () => {
  before(async () => {
    const chain = await buildChain();
    assert.deepEqual(chain.failures, [], "every migration applies");
    db = chain.db;
    for (const [name, id] of Object.entries(U)) {
      await db.exec(`insert into auth.users (id, email, raw_user_meta_data) values ('${id}', '${name}@example.test', '{"full_name":"${name}","role":"${name === "parent" ? "parent" : "student"}"}'::jsonb)`);
    }
    for (const [id, role] of [[U.teacher, "teacher"], [U.teacher2, "teacher"], [U.admin, "admin"]]) {
      await db.exec(`delete from public.user_roles where user_id = '${id}'; insert into public.user_roles (user_id, role) values ('${id}', '${role}')`);
    }
    await db.exec(`
      insert into public.parent_student (parent_id, student_id) values ('${U.parent}', '${U.student}');
      insert into public.courses (id, teacher_id, title, subject, is_published) values ('10000000-0000-4000-8000-000000000001', '${U.teacher}', 'Lecture', 'reading', true);
      insert into public.course_enrollments (course_id, user_id) values ('10000000-0000-4000-8000-000000000001', '${U.student}');
    `);
  });

  it("the committed seed migration is exactly what the content generator produces, and loads completely", async () => {
    const committed = readFileSync(join(here, "../migrations/20261204120100_learning_center_seed.sql"), "utf8");
    assert.equal(committed, buildSeedSql(), "run: node --experimental-strip-types scripts/generate-learning-seed.mts");
    const activities = allActivities();
    assert.equal(Number((await one("select count(*) as n from public.lc_activities")).n), activities.length);
    assert.equal(Number((await one("select count(*) as n from public.lc_activity_keys")).n), activities.length, "every activity has its key");
    assert.equal(Number((await one("select count(*) as n from public.lc_activities where status = 'published'")).n), activities.filter((a) => a.status === "published").length);
    assert.equal(Number((await one("select count(*) as n from public.lc_stories")).n), allStories().length);
    assert.equal(Number((await one("select count(*) as n from public.lc_story_pages")).n), allStories().reduce((n, s) => n + s.pages.length, 0));
  });

  it("students see published content only and can never read an answer key", async () => {
    const visible = await asUser(db, U.student, () => rows("select status, count(*) as n from public.lc_activities group by status"));
    assert.deepEqual(visible.map((r) => r.status), ["published"]);
    assert.equal(await asUser(db, U.student, async () => Number((await one("select count(*) as n from public.lc_stories")).n)), 0, "stories await review");
    await fails(() => asUser(db, U.student, () => rows("select * from public.lc_activity_keys")), /permission denied/);
    const sampleId = (await key("math-tables:6:7")).id;
    assert.equal(await asUser(db, U.student, async () => (await one(`select public.lc_get_key('${sampleId}') as k`)).k), null, "lc_get_key refuses students");
    const reviewed = await asUser(db, U.teacher, async () => (await one(`select public.lc_get_key('${sampleId}') as k`)).k as Record<string, unknown>);
    assert.deepEqual(Object.keys(reviewed).sort(), ["answer", "explanation"], "educators see the key and the explanation");
    await fails(() => asUser(db, U.student, () => rows("select explanation from public.lc_activities limit 1")), /permission denied/);
    await fails(() => asUser(db, U.student, () => rows("select * from public.lc_activities limit 1")), /permission denied/);
    assert.ok((await asUser(db, U.student, () => rows("select id, prompt, payload from public.lc_activities limit 1"))).length === 1, "the columns students need are readable");
    // the payload that students receive has no answer inside it
    const payload = await asUser(db, U.student, async () => (await one("select payload::text as p from public.lc_activities where external_key = 'reading-syllables:banane'")).p);
    assert.ok(!payload.includes("answer"));
  });

  it("grades on the server: correct answers earn 3 stars the first time, 2 the second, and only once", async () => {
    const choice = await key("math-tables:6:7");
    const wrong = await submit(U.student, choice.id, "40");
    assert.equal(wrong.correct, false);
    assert.equal(wrong.stars, 0);
    assert.equal(wrong.answer, null, "the answer is not revealed after the first mistake");
    const right = await submit(U.student, choice.id, choice.answer);
    assert.equal(right.correct, true);
    assert.equal(right.stars, 2, "second attempt = 2 stars");
    assert.equal(right.answer, choice.answer, "shown once correct");
    const again = await submit(U.student, choice.id, choice.answer);
    assert.equal(again.stars, 0, "no extra stars for repeating a solved activity");
    const progress = await asUser(db, U.student, () => one(`select attempts, correct_attempts, best_stars from public.lc_progress where activity_id = '${choice.id}'`));
    assert.deepEqual({ ...progress }, { attempts: 3, correct_attempts: 2, best_stars: 2 });

    const first = await key("math-tables:3:3");
    assert.equal((await submit(U.student, first.id, first.answer)).stars, 3, "first try = 3 stars");

    const second = await key("math-tables:4:4");
    await submit(U.student, second.id, "1");
    const revealed = await submit(U.student, second.id, "2");
    assert.equal(revealed.answer, second.answer, "after the second mistake the answer is shown so the student can learn");
  });

  it("grades ordering and number activities, and rejects malformed answers", async () => {
    const order = await key("reading-syllables:banane");
    assert.equal((await submit(U.student2, order.id, ["na", "ba", "ne"])).correct, false);
    assert.equal((await submit(U.student2, order.id, order.answer)).correct, true);
    const number = await key("math-tables:mixed:0");
    assert.equal((await submit(U.student2, number.id, `${number.answer} `)).correct, true, "spaces around a number are ignored");
    for (const bad of [{ a: 1 }, [1, 2], null]) await fails(() => submit(U.student2, number.id, bad), /answer is not valid/);
    await fails(() => submit(U.student2, order.id, "banane"), /answer is not valid/);
  });

  it("refuses answers for content that is not published, and the client cannot write scores or progress", async () => {
    const draft = await one("select id from public.lc_activities where status = 'in_review' limit 1");
    await fails(() => submit(U.student, draft.id, "x"), /activity not available/);
    const sample = await key("math-tables:2:2");
    await fails(() => asUser(db, U.student, () => db.exec(`insert into public.lc_attempts (user_id, activity_id, attempt_no, answer, is_correct, stars) values ('${U.student}', '${sample.id}', 1, '"4"', true, 3)`)), /permission denied/);
    await fails(() => asUser(db, U.student, () => db.exec(`update public.lc_progress set best_stars = 3 where user_id = '${U.student}'`)), /permission denied/);
    await fails(() => asUser(db, U.student, () => db.exec(`insert into public.lc_progress (user_id, activity_id, best_stars) values ('${U.student}', '${sample.id}', 3)`)), /permission denied/);
    await fails(() => submit(U.stranger, draft.id, "x"), /activity not available/);
  });

  it("a student reads only their own attempts and progress", async () => {
    assert.ok((await asUser(db, U.student, () => rows("select * from public.lc_progress"))).every((r) => r.user_id === U.student));
    assert.equal((await asUser(db, U.stranger, () => rows("select * from public.lc_progress"))).length, 0);
    assert.equal((await asUser(db, U.stranger, () => rows("select * from public.lc_attempts"))).length, 0);
  });

  it("progress reports are visible to the student, a linked parent, the child's teacher and an administrator, and to no one else", async () => {
    const report = (as: string, student: string) => asUser(db, as, () => rows(`select * from public.lc_progress_for('${student}')`));
    assert.ok((await report(U.student, U.student)).length > 0);
    assert.ok((await report(U.parent, U.student)).length > 0, "linked parent");
    assert.ok((await report(U.teacher, U.student)).length > 0, "teacher of the student's course");
    assert.ok((await report(U.admin, U.student)).length > 0, "administrator");
    await fails(() => report(U.stranger, U.student), /not allowed/);
    await fails(() => report(U.student2, U.student), /not allowed/);
    await fails(() => report(U.teacher2, U.student), /not allowed/);
    await fails(() => report(U.parent, U.student2), /not allowed/);
    const totals = (await report(U.student, U.student)).reduce((n, r) => n + r.stars, 0);
    assert.equal(totals, 5, "stars: 2 + 3 from the earlier answers, nothing for repeats");
  });

  it("content review: draft -> in_review -> approved by an educator, published only by an administrator", async () => {
    const created = await asUser(db, U.teacher, async () => (await one(`select public.lc_create_activity('math-tables', 'choice', 'N3', 1, 'table de 2', 'objectif', 'Choisis.', '2 × 9 = ?', null, '{"options":["16","18","20"]}'::jsonb, '"18"'::jsonb, '2 × 9 = 18') as id`)).id as string);
    const row = await one(`select status, origin, author_id from public.lc_activities where id = '${created}'`);
    assert.deepEqual({ ...row }, { status: "draft", origin: "authored", author_id: U.teacher });
    await fails(() => submit(U.student, created, "18"), /activity not available/);
    const set = (as: string, to: string) => asUser(db, as, async () => (await one(`select public.lc_set_status('activity', '${created}', '${to}', 'note') as s`)).s);
    await fails(() => set(U.student, "in_review"), /not allowed/);
    assert.equal(await set(U.teacher, "in_review"), "in_review");
    assert.equal(await set(U.teacher, "approved"), "approved");
    await fails(() => set(U.teacher, "published"), /not allowed/);
    await fails(() => set(U.teacher2, "archived"), /not allowed/);
    assert.equal(await set(U.admin, "published"), "published");
    assert.equal((await submit(U.student2, created, "18")).correct, true, "students can now use it");
    assert.equal(await set(U.admin, "archived"), "archived");
    await fails(() => submit(U.student2, created, "18"), /activity not available/);
    assert.ok(Number((await one(`select count(*) as n from public.lc_review_events where item_ref = '${created}'`)).n) >= 4, "every change is logged");
    assert.equal(await asUser(db, U.student, async () => Number((await one("select count(*) as n from public.lc_review_events")).n)), 0, "students cannot read the review log");
  });

  it("authoring validates the content and is for educators only", async () => {
    const create = (as: string, payload: string, answer: string) => asUser(db, as, () => db.query(`select public.lc_create_activity('math-tables', 'choice', 'N3', 1, 't', 'o', 'Choisis.', 'q', null, '${payload}'::jsonb, '${answer}'::jsonb, 'e')`));
    await fails(() => create(U.student, '{"options":["1","2"]}', '"1"'), /only a teacher or an administrator/);
    await fails(() => create(U.teacher, '{"options":["1","2"]}', '"3"'), /include the correct answer/);
    await fails(() => create(U.teacher, '{"options":["1"]}', '"1"'), /2 to 6 options/);
    await fails(() => asUser(db, U.teacher, () => db.query(`select public.lc_create_story('x', 'y', '', '', 1, 'N1', '[]'::jsonb)`)), /1 to 40 pages|slug|check/);
  });

  it("an administrator publishes a reviewed module in one step; nobody else can", async () => {
    const before = Number((await one("select count(*) as n from public.lc_activities where status = 'published' and module_slug = 'math-problems'")).n);
    assert.equal(before, 0, "word problems start in review");
    await fails(() => asUser(db, U.teacher, () => db.query("select public.lc_publish_reviewed('math-problems')")), /only an administrator/);
    const changed = await asUser(db, U.admin, async () => Number((await one("select public.lc_publish_reviewed('math-problems', 'checked') as n")).n));
    assert.equal(changed, 64);
    assert.equal(Number((await one("select count(*) as n from public.lc_activities where status = 'published' and module_slug = 'math-problems'")).n), 64);
    const problem = await key("math-problems:fruits-add-0");
    assert.equal((await submit(U.student2, problem.id, problem.answer)).correct, true);
  });

  it("preferences: a student edits only their own, and only with the offered choices", async () => {
    const save = (as: string, user: string, sql: string) => asUser(db, as, () => db.exec(`insert into public.lc_preferences (user_id, ${sql.split("|")[0]}) values ('${user}', ${sql.split("|")[1]}) on conflict (user_id) do update set ${sql.split("|")[0].split(", ").map((c, i) => `${c} = ${sql.split("|")[1].split(", ")[i]}`).join(", ")}`));
    await save(U.student, U.student, "subjects, goals|'{reading,math}', '{read_better,focus}'");
    assert.equal((await asUser(db, U.student, () => rows("select subjects from public.lc_preferences")))[0].subjects.length, 2);
    await fails(() => save(U.student, U.student, "subjects|'{astrology}'"), /violates check constraint/);
    await fails(() => save(U.student, U.student, "goals|'{be_the_best}'"), /violates check constraint/);
    await fails(() => save(U.student, U.student2, "subjects|'{math}'"), /row-level security/);
    assert.equal((await asUser(db, U.student2, () => rows("select * from public.lc_preferences"))).length, 0, "nobody reads another student's preferences");
    assert.equal(await asUser(db, U.student, async () => (await one("select public.lc_student_level() as l")).l), "N1", "default level");
    await save(U.student, U.student, "level_code|'N3'");
    assert.equal(await asUser(db, U.student, async () => (await one("select public.lc_student_level() as l")).l), "N3", "the student's own choice wins");
  });

  it("the level follows the student's class when the school has one and the student has not chosen", async () => {
    await db.exec(`
      insert into public.schools (id, name, slug) values ('20000000-0000-4000-8000-000000000001', 'Ecole test', 'ecole-test');
      insert into public.academic_years (id, school_id, name, starts_on, ends_on) values ('20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000001', '2026', '2026-09-01', '2027-06-30');
      insert into public.grade_levels (id, school_id, name, sort_order) values ('20000000-0000-4000-8000-000000000003', '20000000-0000-4000-8000-000000000001', '4e année', 4);
      insert into public.classes (id, school_id, academic_year_id, grade_level_id, name) values ('20000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000003', 'A');
      insert into public.school_memberships (id, school_id, user_id, membership_role, status) values ('20000000-0000-4000-8000-000000000005', '20000000-0000-4000-8000-000000000001', '${U.student2}', 'student', 'active');
      insert into public.student_enrollments (school_id, academic_year_id, class_id, membership_id, status, enrolled_on) values ('20000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000004', '20000000-0000-4000-8000-000000000005', 'active', '2026-09-01');
    `);
    assert.equal(await asUser(db, U.student2, async () => (await one("select public.lc_student_level() as l")).l), "N4", "4th grade maps to Niveau 4 by the editable default mapping");
  });

  it("stories: progress is validated, completes on the last page, and unpublished stories are refused", async () => {
    await fails(() => asUser(db, U.student, () => db.query("select public.lc_save_story_progress('le-ballon-de-kiese', 1)")), /story not available/);
    await asUser(db, U.admin, () => db.query("select public.lc_publish_stories('relu')"));
    const save = (page: number) => asUser(db, U.student, async () => (await one(`select public.lc_save_story_progress('le-ballon-de-kiese', ${page}) as r`)).r as Record<string, any>);
    assert.equal((await save(2)).completed, false);
    await fails(() => save(0), /page out of range/);
    await fails(() => save(99), /page out of range/);
    assert.equal((await save(5)).completed, true);
    assert.equal((await save(1)).lastPage, 1);
    const stored = await asUser(db, U.student, () => one("select last_page, completed_at is not null as done from public.lc_story_progress where story_slug = 'le-ballon-de-kiese'"));
    assert.deepEqual({ ...stored }, { last_page: 5, done: true }, "going back never un-completes a story");
    assert.ok((await asUser(db, U.student, () => rows("select * from public.lc_story_pages where story_slug = 'le-ballon-de-kiese'"))).length === 5);
    assert.equal((await asUser(db, U.parent, () => rows("select * from public.lc_stories_progress_for('" + U.student + "')"))).length, 1);
    await fails(() => asUser(db, U.stranger, () => rows(`select * from public.lc_stories_progress_for('${U.student}')`)), /not allowed/);
  });

  it("levels are editable by administrators only (a student's update changes nothing)", async () => {
    await asUser(db, U.student, () => db.exec("update public.lc_levels set grade_sort_min = 9 where code = 'N2'"));
    assert.equal((await one("select grade_sort_min as g from public.lc_levels where code = 'N2'")).g, 2, "unchanged");
    await asUser(db, U.admin, () => db.exec("update public.lc_levels set grade_sort_min = 7, grade_sort_max = 7 where code = 'N6'"));
    assert.equal((await one("select grade_sort_min as g from public.lc_levels where code = 'N6'")).g, 7);
  });
});
