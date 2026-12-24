-- ACADEMIA POLIGLOTA TEACHERS ACADEMY
-- Coordinator operations. Run in Supabase SQL Editor.
-- Replace the sample email with the exact teacher email when prompted.

-- 0) UPDATE A TEACHER'S DISPLAY NAME IF THE AUTH INVITATION DID NOT INCLUDE IT.
update public.teacher_profiles
set full_name='Teacher Full Name', updated_at=now()
where lower(email)=lower('teacher@example.com');

-- 1) VIEW ALL TEACHERS, TRAINING, LATEST TEST AND READINESS
select
  p.full_name,
  p.email,
  p.created_at as account_created,
  coalesce(lp.completed_lessons,0) as completed_lessons,
  coalesce(attempts.attempt_count,0) as assessment_attempts,
  attempts.latest_knowledge_score,
  attempts.latest_total_score,
  attempts.latest_attempt_status,
  r.status as readiness_status,
  r.certificate_type,
  r.approved_responsibilities
from public.teacher_profiles p
left join (
  select teacher_id, count(*) filter (where completed) as completed_lessons
  from public.teacher_lesson_progress group by teacher_id
) lp on lp.teacher_id=p.id
left join (
  select distinct on (teacher_id)
    teacher_id,
    count(*) over (partition by teacher_id) as attempt_count,
    knowledge_score as latest_knowledge_score,
    total_score as latest_total_score,
    status as latest_attempt_status
  from public.assessment_attempts
  order by teacher_id, attempt_number desc
) attempts on attempts.teacher_id=p.id
left join public.teacher_readiness r on r.teacher_id=p.id
where p.role='teacher'
order by p.created_at desc;

-- 2) AUTHORISE EXTRA FINAL-EXAM ATTEMPTS AFTER THE FIRST THREE.
-- Example: authorise two additional attempts for one teacher.
update public.teacher_readiness r
set extra_attempts_authorized = 2,
    updated_at = now()
from public.teacher_profiles p
where p.id=r.teacher_id
  and lower(p.email)=lower('teacher@example.com');

-- 3) REVIEW A LESSON PLAN.
-- Set status to 'approved' or 'revision_required'. Add specific feedback.
update public.lesson_plan_submissions l
set status='approved',
    coordinator_feedback='Approved. The plan meets the required standard.',
    reviewed_by=(select id from public.teacher_profiles where lower(email)='paulo@poliglotaangola.com'),
    reviewed_at=now()
where l.id='PASTE-LESSON-PLAN-UUID-HERE'::uuid;

-- 4) RECORD A LIVE PRACTICAL ASSESSMENT.
-- Enter each component as a percentage from 0 to 100.
-- If a component is not part of the teacher's assigned responsibilities, assess
-- the applicable agreed practical criteria rather than inventing a zero score.
insert into public.practical_assessments
  (teacher_id,platform_score,teams_score,live_lesson_score,overall_score,feedback,status,assessed_by,assessed_at)
select
  p.id,
  90, -- teaching platform demonstration
  85, -- Microsoft Teams demonstration (as applicable to assigned responsibilities)
  88, -- live lesson taught to the Academic Coordinator
  (90+85+88)/3.0,
  'Add specific strengths, development points and required follow-up.',
  case when (90+85+88)/3.0 >= 70 then 'passed' else 'failed' end,
  c.id,
  now()
from public.teacher_profiles p
cross join public.teacher_profiles c
where lower(p.email)=lower('teacher@example.com')
  and lower(c.email)='paulo@poliglotaangola.com';

-- 5) APPLY THE PRACTICAL COMPONENT TO THE LATEST KNOWLEDGE ATTEMPT.
-- Practical contributes 10 points: practical percentage / 10.
-- Final pass requires >=80/100 overall AND >=70 in every knowledge section
-- AND >=70 in the practical assessment.
with practical as (
  select teacher_id, overall_score
  from public.practical_assessments
  where teacher_id=(select id from public.teacher_profiles where lower(email)='teacher@example.com')
  order by assessed_at desc limit 1
), latest as (
  select id, teacher_id, knowledge_score, section_scores
  from public.assessment_attempts
  where teacher_id=(select id from public.teacher_profiles where lower(email)='teacher@example.com')
  order by attempt_number desc limit 1
)
update public.assessment_attempts a
set practical_score=round(practical.overall_score/10.0,2),
    total_score=round(latest.knowledge_score + practical.overall_score/10.0,2),
    passed=(
      latest.knowledge_score + practical.overall_score/10.0 >= 80
      and practical.overall_score >= 70
      and not exists (
        select 1 from jsonb_each_text(latest.section_scores) s
        where s.value::numeric < 70
      )
    ),
    status=case when (
      latest.knowledge_score + practical.overall_score/10.0 >= 80
      and practical.overall_score >= 70
      and not exists (select 1 from jsonb_each_text(latest.section_scores) s where s.value::numeric < 70)
    ) then 'passed' else 'failed' end,
    reviewed_by=(select id from public.teacher_profiles where lower(email)='paulo@poliglotaangola.com'),
    reviewed_at=now()
from practical, latest
where a.id=latest.id;

-- 6) FINAL APPROVAL TO TEACH.
-- Run only after all 46 training lessons are completed, the lesson plan is approved,
-- the final assessment has passed, and the live practical assessment has passed.
-- Select the responsibility-specific certificate type:
-- 'certified_teacher' OR 'certified_online_corporate'. Change the value below accordingly.
update public.teacher_readiness r
set status='approved_to_teach',
    certificate_type='certified_teacher',
    approved_responsibilities=array['General English','Business English','Face-to-face'],
    approval_notes='Final review completed by the Academic Coordinator.',
    approved_by=(select id from public.teacher_profiles where lower(email)='paulo@poliglotaangola.com'),
    approved_at=now(),
    updated_at=now()
from public.teacher_profiles p
where p.id=r.teacher_id
  and lower(p.email)=lower('teacher@example.com')
  and (select count(*) from public.teacher_lesson_progress tlp where tlp.teacher_id=p.id and tlp.completed=true)=46
  and exists (
    select 1 from public.assessment_attempts a
    where a.teacher_id=p.id and a.passed=true
  )
  and exists (
    select 1 from public.lesson_plan_submissions l
    where l.teacher_id=p.id and l.status='approved'
  )
  and exists (
    select 1 from public.practical_assessments pa
    where pa.teacher_id=p.id and pa.status='passed' and pa.overall_score>=70
  );

-- 7) ISSUE A TRAINING COMPLETION CERTIFICATE.
-- This is separate from permission to teach. It can be issued once all 46 lessons
-- are complete and the teacher has passed the knowledge stage (awaiting_practical
-- or already passed). It does NOT mean the teacher is approved to teach.
insert into public.teacher_certificates
  (teacher_id,certificate_type,certificate_code,issued_by,metadata)
select
  p.id,
  'training_completion',
  'AP-TA-TR-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
  c.id,
  jsonb_build_object('training_lessons_completed',46,'knowledge_stage','passed')
from public.teacher_profiles p
cross join public.teacher_profiles c
where lower(p.email)=lower('teacher@example.com')
  and lower(c.email)='paulo@poliglotaangola.com'
  and (select count(*) from public.teacher_lesson_progress tlp where tlp.teacher_id=p.id and tlp.completed=true)=46
  and exists (select 1 from public.assessment_attempts a where a.teacher_id=p.id and a.status in ('awaiting_practical','passed'))
  and not exists (select 1 from public.teacher_certificates tc where tc.teacher_id=p.id and tc.certificate_type='training_completion');

-- 8) ISSUE THE TEACHING CERTIFICATE AFTER FINAL APPROVAL.
-- The readiness.certificate_type must be 'certified_teacher' or
-- 'certified_online_corporate', depending on the teacher's assigned responsibilities.
insert into public.teacher_certificates
  (teacher_id,certificate_type,certificate_code,issued_by,metadata)
select
  p.id,
  r.certificate_type,
  'AP-TA-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12)),
  c.id,
  jsonb_build_object('approved_responsibilities',r.approved_responsibilities,'issued_by_email',c.email)
from public.teacher_profiles p
join public.teacher_readiness r on r.teacher_id=p.id
cross join public.teacher_profiles c
where lower(p.email)=lower('teacher@example.com')
  and lower(c.email)='paulo@poliglotaangola.com'
  and r.status='approved_to_teach'
  and r.certificate_type in ('certified_teacher','certified_online_corporate')
  and not exists (
    select 1 from public.teacher_certificates tc
    where tc.teacher_id=p.id and tc.certificate_type=r.certificate_type
  );

-- 8) VIEW LESSON PLANS AWAITING REVIEW.
select p.full_name,p.email,l.id,l.course_type,l.level,l.title,l.status,l.submitted_at,l.plan_content
from public.lesson_plan_submissions l
join public.teacher_profiles p on p.id=l.teacher_id
where l.status='submitted'
order by l.submitted_at;

-- 9) VIEW PRACTICAL ASSESSMENT HISTORY.
select p.full_name,p.email,pa.*
from public.practical_assessments pa
join public.teacher_profiles p on p.id=pa.teacher_id
order by pa.assessed_at desc;
