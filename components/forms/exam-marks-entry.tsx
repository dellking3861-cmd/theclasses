"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

type Exam = { id: string; title: string; total_marks: number; course_id: string; course: { title: string } | null };
type Result = { marks_obtained: number | null; percentage: number | null; grade: string | null; is_passed: boolean | null };

const fieldClass =
  "flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent";

/**
 * Pick an exam, type each enrolled student's marks, save. Percentage, grade and pass are worked out by the database.
 * Blank rows are left as they are. Pass teacherId to limit the list to that teacher's courses.
 */
export function ExamMarksEntry({ teacherId }: { teacherId?: string }) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState("");
  const [students, setStudents] = useState<{ id: string; name: string }[]>([]);
  const [results, setResults] = useState<Record<string, Result>>({});
  const [marks, setMarks] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const exam = exams.find((e) => e.id === examId);

  useEffect(() => {
    let q = supabase
      .from("exams")
      .select("id, title, total_marks, course_id, course:courses!inner(title, teacher_id)")
      .order("scheduled_at", { ascending: false });
    if (teacherId) q = q.eq("course.teacher_id", teacherId);
    q.then(({ data, error }) => (error ? toast.error("Could not load exams") : setExams((data ?? []) as unknown as Exam[])));
  }, [supabase, teacherId]);

  useEffect(() => {
    if (!exam) return;
    let active = true;
    Promise.all([
      supabase.rpc("course_roster", { p_course_id: exam.course_id }),
      supabase.from("exam_results").select("student_id, marks_obtained, percentage, grade, is_passed").eq("exam_id", exam.id),
    ]).then(([enr, res]) => {
      if (!active) return;
      setLoading(false);
      if (enr.error || res.error) return toast.error((enr.error ?? res.error)!.message);
      const list = ((enr.data ?? []) as { student_id: string; full_name: string }[]).map((r) => ({ id: r.student_id, name: r.full_name || "Unnamed student" }));
      const saved = Object.fromEntries((res.data ?? []).map((r) => [r.student_id, r as Result]));
      setStudents(list);
      setResults(saved);
      setMarks(Object.fromEntries(list.map((s) => [s.id, saved[s.id]?.marks_obtained?.toString() ?? ""])));
    });
    return () => {
      active = false;
    };
  }, [supabase, exam]);

  const invalid = (v: string) => v !== "" && !(Number(v) >= 0 && Number(v) <= (exam?.total_marks ?? 0));

  async function save() {
    if (!exam) return;
    const rows = students.filter((s) => marks[s.id] !== "").map((s) => ({ exam_id: exam.id, student_id: s.id, marks_obtained: Number(marks[s.id]) }));
    if (rows.length === 0) return toast.error("Enter marks for at least one student");
    if (students.some((s) => invalid(marks[s.id]))) return toast.error(`Marks must be between 0 and ${exam.total_marks}`);
    setSaving(true);
    const { data, error } = await supabase
      .from("exam_results")
      .upsert(rows, { onConflict: "exam_id,student_id" })
      .select("student_id, marks_obtained, percentage, grade, is_passed");
    setSaving(false);
    if (error) return toast.error(error.message);
    setResults({ ...results, ...Object.fromEntries((data ?? []).map((r) => [r.student_id, r as Result])) });
    toast.success(`Marks saved for ${rows.length} student${rows.length === 1 ? "" : "s"}`);
    router.refresh();
  }

  return (
    <Card className="mb-6">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <h2 className="font-semibold text-slate-900">Enter exam marks</h2>
        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
          Exam
          <select className={fieldClass} value={examId} onChange={(e) => { setExamId(e.target.value); setLoading(Boolean(e.target.value)); setStudents([]); }}>
            <option value="">Select exam</option>
            {exams.map((e) => (
              <option key={e.id} value={e.id}>{e.title}{e.course ? ` · ${e.course.title}` : ""} ({e.total_marks} marks)</option>
            ))}
          </select>
        </label>

        {exams.length === 0 && <p className="text-sm text-slate-500">No exams yet. An admin creates them from the Exams page.</p>}

        {exam && !loading && students.length === 0 && (
          <p className="text-sm text-slate-500">No students are enrolled in this exam&apos;s course. An admin enrols them from the Students page.</p>
        )}

        {exam && students.length > 0 && (
          <>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {students.map((s) => {
                const r = results[s.id];
                return (
                  <li key={s.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <span className="text-sm font-medium text-slate-900">{s.name}</span>
                    <div className="flex items-center gap-3">
                      {r?.grade && (
                        <span className="flex items-center gap-2 text-xs text-slate-500">
                          {Math.round(Number(r.percentage))}%
                          <Badge variant={r.is_passed ? "success" : "danger"}>{r.grade}</Badge>
                        </span>
                      )}
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={exam.total_marks}
                        step="0.5"
                        aria-label={`Marks for ${s.name}, out of ${exam.total_marks}`}
                        aria-invalid={invalid(marks[s.id])}
                        className={`${fieldClass} w-24 ${invalid(marks[s.id]) ? "border-red-500" : ""}`}
                        value={marks[s.id] ?? ""}
                        onChange={(e) => setMarks({ ...marks, [s.id]: e.target.value })}
                      />
                      <span className="text-sm text-slate-500">/ {exam.total_marks}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
            <Button onClick={save} isLoading={saving}>Save marks</Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
