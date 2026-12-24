# Academia Poliglota Teachers Academy

A responsive teacher onboarding and readiness portal built with HTML, CSS and vanilla JavaScript. It is designed for a separate Supabase project and GitHub/Vercel deployment.

## Included in this version

- Institutional sign-in only; no teacher self-registration in the website.
- Roles: Academic Coordinator and Teacher.
- 10 training modules with 46 lessons, handbook, quick reference and working templates.
- Institutional rules updated from the Academic Coordinator's confirmed procedures.
- Bilingual English/Portuguese policy sections and a language selector for the main navigation.
- Teacher dashboard and lesson progress synchronisation through Supabase.
- Final randomised knowledge assessment: seven weighted sections, five questions per section, 35 questions per attempt, three attempts by default.
- Minimum 70% in every knowledge section; knowledge assessment contributes 90 points to the final score.
- Lesson-plan submission form.
- Live practical assessment workflow: teaching-platform demonstration, Microsoft Teams skills (as relevant to assigned responsibilities) and a live lesson taught to the Academic Coordinator. Practical component contributes 10 points.
- Supabase tables for lesson progress, video progress, assessment attempts, lesson plans, practical assessments, readiness and certificates.
- Coordinator SQL operations for reviewing submissions, granting extra attempts, scoring practical assessments, approving teachers and issuing certificates.
- Mobile-responsive layout.

## Important scope notes before official launch

1. The language selector currently translates the main navigation and some interface labels. The institutional handbook's key policy sections are bilingual. The full set of 46 lesson texts and the final question bank are currently English-first and still require a complete Portuguese translation before the Academy can be described as fully bilingual.
2. The Academic Coordinator's actual tutorial videos have not been recorded or supplied. The player and watched-progress tracking are ready; add each approved video to `assets/videos/` and attach it to its lesson in `js/content.js` using the example below.
3. The final exam question bank is delivered in the browser. It includes multiple-choice, true/false, scenario, ordering, matching and identify-the-mistake questions. Video-based questions should be added after the official tutorials have been recorded. The browser-delivered answer key can be inspected by a technically skilled user, so this is not a tamper-proof high-stakes examination. The Academic Coordinator must verify competence through the live practical assessment and final approval.
4. This portal does not replace the existing class administration system. Administration creates classes and timetables; the Academic Coordinator assigns teachers. The course plans for A1, A2, B1, B1+, B2 and C1 are intentionally not reproduced here.
5. No downloadable resource library was added, as requested.

## 1. Upload to GitHub

1. Extract the ZIP.
2. Open the `academia-poliglota-teachers-academy` folder.
3. Upload the **contents** of that folder to the root of your GitHub repository. `index.html` must be in the repository root.
4. Keep the folder structure intact: `css/`, `js/`, `sql/`, `assets/`.

## 2. Create and configure the separate Supabase project

Use a new Supabase project, separate from the existing assessment application.

1. Create the new Supabase project.
2. Open **SQL Editor → New query**.
3. Copy the complete contents of `sql/setup.sql` into the editor and run it once.
4. Open **Authentication → Settings** and turn OFF **Allow new users to sign up**. This is a private staff system.
5. Open **Authentication → Users**.
6. Create/invite `paulo@poliglotaangola.com` first. The SQL trigger assigns this exact email the `academic_coordinator` role.
7. Create/invite each teacher from the same Users area. Teachers cannot create their own accounts through the website.
8. If Paulo's Auth user already existed before the SQL trigger was installed, run this in SQL Editor:

```sql
update public.teacher_profiles
set role = 'academic_coordinator'
where lower(email) = 'paulo@poliglotaangola.com';

insert into public.teacher_readiness (teacher_id)
select id from public.teacher_profiles
on conflict (teacher_id) do nothing;
```

The account creation/invitation is done in Supabase Authentication. All database structure, access policies, functions, triggers and operational updates are handled through SQL Editor queries.

## 3. Connect the website to Supabase

Open `js/app.js` and set the two constants at the top:

```js
const SUPABASE_URL = "YOUR_SUPABASE_PROJECT_URL";
const SUPABASE_ANON_KEY = "YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY";
```

Use the Project URL and the publishable/anon key from Supabase Project Settings → API. Never use the `service_role` key in the browser. Save and push the changes to GitHub.

## 4. Deploy on Vercel

1. Import the GitHub repository into Vercel.
2. Framework preset: **Other**.
3. Build command: leave empty.
4. Output directory: leave empty (root).
5. Deploy.

The site is static; there is no Node build step.

## 5. Teacher workflow

1. Coordinator creates/invites the teacher's institutional account.
2. Teacher signs in and completes the 10 modules / 46 lessons.
3. Teacher watches any tutorial video attached to a lesson; the player records completion when the video reaches the end.
4. Teacher takes the final knowledge assessment. Five questions are randomly selected from each of seven sections. Each section must reach at least 70%. Three attempts are available by default.
5. If the teacher needs more attempts, the Coordinator authorises them using `sql/coordinator-operations.sql`.
6. Teacher submits a complete lesson plan through the Assessment & Certification page.
7. Coordinator reviews the lesson plan, assesses the teacher's platform and Teams skills as relevant, and observes a live lesson.
8. Knowledge score (maximum 90) plus practical score (maximum 10) must reach at least 80/100 overall. Every knowledge section and the practical assessment must reach at least 70%.
9. Coordinator performs the final approval and issues the appropriate certificate.

A teacher is **not** automatically approved after finishing the online lessons or knowledge test.

## 6. Coordinator SQL operations

Open `sql/coordinator-operations.sql` in Supabase SQL Editor. It contains queries to:

- View all teachers and their progress/results/readiness.
- Authorise extra attempts.
- Approve a lesson plan or request revision.
- Record platform, Teams and live-lesson practical scores.
- Calculate the final score and pass result.
- Approve a teacher after all requirements are satisfied.
- Issue a Training Completion Certificate separately from the teaching-approval certificate.
- Review lesson plans and practical assessment history.

Replace `teacher@example.com`, UUID placeholders and sample scores before running each query. Review the query comments carefully. The final approval query checks for 46 completed lessons, a passed assessment, an approved lesson plan and a passed practical assessment.

## 7. Add the official videos hosted in GitHub

The Academic Coordinator records the videos. Add compact MP4 files to `assets/videos/`. Naming suggestions and the exact content.js integration pattern are in `assets/videos/README.md`.

Example lesson object:

```js
{
  title: "Teaching platform overview",
  tag: "Video tutorial",
  intro: "Learn the main teaching-platform workflow.",
  outcome: "You can navigate the platform and deliver a lesson.",
  body: "Read these steps before watching...",
  video: {
    title: "Teaching platform overview",
    url: "assets/videos/01-teaching-platform-overview.mp4",
    description: "Official Academia Poliglota tutorial."
  }
}
```

When a video is attached to a lesson, the teacher must watch it to the end before marking that lesson complete. Video completion is synchronised to Supabase for signed-in teachers.

## 8. Important institutional rules already included

- Teachers arrive at work at least five minutes before their scheduled start and are in class/on the online call five minutes before the lesson.
- If late, teachers inform Administration before the lesson starts. Absence/illness is reported to the Academic Coordinator as early as possible so a replacement can be arranged.
- Staff arrival/departure attendance is recorded using the biometric system.
- Student communication is only through the academic platform's system chat.
- Institutional channels include Teams, WhatsApp, email, the academic platform and telephone.
- Company-supplied polo is required for every class; jeans are not permitted. Hygiene and professional presentation are required.
- Lesson records include topic, unit/pages, students present/absent, homework, observations and completion status, and must be submitted before the end of the day.
- Administration creates classes/timetables; the Academic Coordinator assigns teachers.
- Course structure: approximately 75 hours, 12 units, 2 × 90-minute or 3 × 60-minute lessons weekly; levels A1, A2, B1, B1+, B2 and C1.
- Assessment: participation, homework, speaking, written assessments, unit tests after every three units, speaking showcase in the following lesson and final examination after Unit 12.
- Disciplinary sequence: verbal warning, written warning, performance improvement plan, suspension from teaching and termination; multiple measures may apply at the same time.

The institutional handbook content is a training reference. The employment contract and formally approved policies remain authoritative if they contain more specific requirements.
