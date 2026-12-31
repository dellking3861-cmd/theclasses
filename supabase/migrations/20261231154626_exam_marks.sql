-- Exam marks entry: admins and the course's teacher write exam_results; the database derives % / grade / pass.

CREATE POLICY "Admins manage exam results" ON exam_results FOR ALL TO authenticated
  USING (is_admin()) WITH CHECK (is_admin());

CREATE POLICY "Teachers manage course exam results" ON exam_results FOR ALL TO authenticated
  USING (is_staff() AND EXISTS (
    SELECT 1 FROM exams e JOIN courses c ON c.id = e.course_id JOIN teachers t ON t.id = c.teacher_id
    WHERE e.id = exam_results.exam_id AND t.user_id = auth.uid()))
  WITH CHECK (is_staff() AND EXISTS (
    SELECT 1 FROM exams e JOIN courses c ON c.id = e.course_id JOIN teachers t ON t.id = c.teacher_id
    WHERE e.id = exam_results.exam_id AND t.user_id = auth.uid()));

-- Teachers also need their own courses' draft exams to enter marks
CREATE POLICY "Teachers view course exams" ON exams FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM courses c JOIN teachers t ON t.id = c.teacher_id
    WHERE c.id = exams.course_id AND t.user_id = auth.uid()));

-- Definer so the exam's totals are readable whatever the writer's exams policies allow
CREATE OR REPLACE FUNCTION public.exam_result_derive()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_total numeric;
  v_pass numeric;
  v_pct numeric;
BEGIN
  IF NEW.marks_obtained IS NULL THEN
    RETURN NEW;
  END IF;
  SELECT total_marks, passing_marks INTO v_total, v_pass FROM public.exams WHERE id = NEW.exam_id;
  IF NEW.marks_obtained < 0 OR NEW.marks_obtained > v_total THEN
    RAISE EXCEPTION 'Marks must be between 0 and %', v_total USING ERRCODE = 'check_violation';
  END IF;
  v_pct := round(NEW.marks_obtained * 100 / v_total, 2);
  NEW.percentage := v_pct;
  NEW.is_passed := NEW.marks_obtained >= coalesce(v_pass, v_total / 2);
  NEW.grade := CASE WHEN v_pct >= 80 THEN 'A' WHEN v_pct >= 70 THEN 'B' WHEN v_pct >= 60 THEN 'C'
                    WHEN v_pct >= 50 THEN 'D' ELSE 'F' END;
  IF TG_OP = 'INSERT' OR NEW.marks_obtained IS DISTINCT FROM OLD.marks_obtained THEN
    NEW.graded_at := now();
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.exam_result_derive() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER exam_result_derive BEFORE INSERT OR UPDATE ON exam_results
  FOR EACH ROW EXECUTE FUNCTION public.exam_result_derive();
