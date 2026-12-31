import { test } from "node:test";
import assert from "node:assert/strict";
import { freshDb, as, seedUsers } from "./setup.mjs";

const A = "00000000-0000-0000-0000-0000000000a1", T = "00000000-0000-0000-0000-0000000000a2";
const T2 = "00000000-0000-0000-0000-0000000000a3", S = "00000000-0000-0000-0000-0000000000a4";

test("exam marks: who may enter them, and derived %, grade, pass", async () => {
  const db = await freshDb();
  await seedUsers(db, [{ id: A, role: "admin" }, { id: T, role: "teacher" }, { id: T2, role: "teacher" }, { id: S, role: "student" }]);
  const tid = (await db.query("INSERT INTO teachers (user_id) VALUES ($1) RETURNING id", [T])).rows[0].id;
  await db.query("INSERT INTO teachers (user_id) VALUES ($1)", [T2]);
  const sid = (await db.query("INSERT INTO students (user_id) VALUES ($1) RETURNING id", [S])).rows[0].id;
  const cid = (await db.query("INSERT INTO courses (title, slug, course_type, teacher_id) VALUES ('M', 'm', 'board', $1) RETURNING id", [tid])).rows[0].id;
  // draft exam out of 50, pass at 20
  const eid = (await db.query("INSERT INTO exams (course_id, teacher_id, title, scheduled_at, total_marks, passing_marks) VALUES ($1, $2, 'E', now(), 50, 20) RETURNING id", [cid, tid])).rows[0].id;

  assert.equal((await as(db, T, "SELECT id FROM exams")).length, 1); // own draft exam visible
  assert.equal((await as(db, T2, "SELECT id FROM exams")).length, 0);

  const ins = "INSERT INTO exam_results (exam_id, student_id, marks_obtained) VALUES ($1, $2, $3) ON CONFLICT (exam_id, student_id) DO UPDATE SET marks_obtained = EXCLUDED.marks_obtained RETURNING percentage, grade, is_passed";
  await assert.rejects(as(db, T2, ins, [eid, sid, 10])); // not their course
  await assert.rejects(as(db, S, ins, [eid, sid, 50]));
  await assert.rejects(as(db, T, ins, [eid, sid, 51])); // above total
  await assert.rejects(as(db, T, ins, [eid, sid, -1]));

  const [r] = await as(db, T, ins, [eid, sid, 36]);
  assert.deepEqual([Number(r.percentage), r.grade, r.is_passed], [72, "B", true]);
  const [r2] = await as(db, A, ins, [eid, sid, 15]); // admin corrects it
  assert.deepEqual([Number(r2.percentage), r2.grade, r2.is_passed], [30, "F", false]);
  assert.equal((await as(db, S, "SELECT id FROM exam_results")).length, 1);
});
