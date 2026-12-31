import { requireAuth } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, EmptyState } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ExamMarksEntry } from "@/components/forms/exam-marks-entry";
import { FileText } from "lucide-react";

export const metadata = { title: "Exam Marks" };

export default async function TeacherExamMarksPage() {
  const user = await requireAuth("teacher");
  const supabase = await createClient();
  const { data: teacher } = await supabase.from("teachers").select("id").eq("user_id", user.id).maybeSingle();

  return (
    <div>
      <PageHeader title="Exam Marks" description="Enter marks for your courses' exams" />
      {teacher ? (
        <ExamMarksEntry teacherId={teacher.id} />
      ) : (
        <Card><CardContent><EmptyState icon={FileText} title="No teacher profile" description="Ask the office to finish setting up your teacher account." /></CardContent></Card>
      )}
    </div>
  );
}
