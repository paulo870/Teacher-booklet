# Academia Poliglota — Teachers Academy

A responsive, self-paced teacher onboarding website built with HTML, CSS and vanilla JavaScript. It includes the handbook, a structured training path, lesson planning resources, course-management guidance, teaching-platform guidance, Microsoft Teams training, quick-reference FAQs, quizzes, local progress tracking and optional Supabase authentication/progress tracking.

## 1. Run it immediately

1. Upload the contents of this folder to a GitHub repository.
2. Make sure `index.html` is in the repository root.
3. Deploy the repository to Vercel using the **Other** framework preset.
4. Open the deployed URL.

If Supabase is not configured, the site runs in **Preview mode**. A teacher can enter a name/email, explore all modules and save progress in that browser. Preview mode is useful for testing, but it is not a shared production account system.

## 2. Enable real teacher accounts and shared progress

1. Create a Supabase project.
2. Open the Supabase SQL Editor and run `sql/setup.sql`.
3. In `js/app.js`, set:
   - `SUPABASE_URL` to the Project URL.
   - `SUPABASE_ANON_KEY` to the publishable/anon key.
4. Do not use a service-role key in frontend code.
5. Deploy again.
6. Create your own account, then promote it to admin using the SQL comment at the bottom of `sql/setup.sql`.
7. For a private staff academy, configure Supabase Auth so only approved staff can register. Do not leave unrestricted public registration enabled for a private institution.

The SQL creates `teacher_profiles` and `teacher_lesson_progress`. Teachers can read/write their own progress. Admins can view all teacher progress. Review the policies with your Supabase administrator before using real staff data.

## 3. Important content that management must customise before official launch

This is a working platform and a substantial first edition of the training content. Some Academia Poliglota internal procedures were not provided, so the site deliberately does not invent them.

Before inviting teachers, update and approve:

- Exact lateness, absence, substitution and make-up lesson rules.
- Official Academic Coordination, Administration and technical-support contacts.
- Current class registration workflow and exact system fields.
- Attendance status definitions and deadlines.
- Official grading scale, assessment deadlines and result correction procedure.
- Student privacy, safeguarding, recording and data-retention policies.
- Official teaching-platform URL and any login instructions.
- Current screenshots and screen-recording videos for your deployed teaching platform and administration system.
- Whether teachers can create classes or only view assigned classes.
- Whether course completion requires a demonstration lesson or manager sign-off.

The handbook states that current approved policies and employment terms take precedence. This is intentional: do not publish unapproved rules as institutional policy.

## 4. Add videos

Each lesson can be extended with a video. In `js/app.js`, the lesson renderer can be enhanced with video records; the current starter content is text-first and does not pretend that placeholder videos are real tutorials.

Recommended workflow:
1. Record short screen tutorials (2–5 minutes each).
2. Host them on an institutional video account or an approved private/unlisted platform.
3. Add each video's embed URL and description to the relevant lesson.
4. Do not upload student faces, names, grades or private class information without authorisation.

For YouTube embeds use an embed URL such as `https://www.youtube-nocookie.com/embed/VIDEO_ID`. For Microsoft Teams, use current Microsoft support resources and record a local demonstration using the Teams version your teachers will use.

## 5. Edit training content

All training text is in `js/content.js`:
- `modules`: modules and lessons.
- `faq`: quick reference questions.
- `handbook`: handbook sections.

Edit the text in this file. Keep the JSON-like JavaScript syntax valid. The lesson content is intentionally independent of the website layout.

## 6. Add an official video to a lesson (recommended content structure)

Add a `video` property to a lesson object in `js/content.js`:
```js
{
  "title": "Share your screen in Microsoft Teams",
  "tag": "Practical tutorial",
  "intro": "Learn to share the correct window safely.",
  "outcome": "You can share the teaching platform without exposing private information.",
  "body": "Step-by-step lesson text...",
  "video": {
    "title": "Screen sharing demonstration",
    "url": "https://www.youtube-nocookie.com/embed/VIDEO_ID",
    "description": "A short demonstration recorded for Academia Poliglota."
  }
}
```
Then add a video card to `renderLesson()` in `js/app.js` if you want it rendered inline. Only use trusted embed URLs.

## 7. Suggested repository structure

```text
/
  index.html
  README.md
  css/
    style.css
  js/
    app.js
    content.js
  sql/
    setup.sql
  assets/
```

## 8. Microsoft Teams reference

Official Microsoft Teams help and learning:
https://support.microsoft.com/teams

The Teams interface changes over time. Re-record screenshots and demonstrations when the institutional version or interface changes.

## 9. Limitations and production notes

- The academy is a training and reference portal, not a replacement for your existing class administration system.
- The class-registration lessons describe the safe process at a high level because the exact live system screens and role permissions were not supplied.
- Local preview progress is stored only in the browser/device.
- Supabase is required for real accounts and cross-device progress.
- Certificate generation, manager approval, file uploads and class registration actions are not enabled in this first release. They should be added only after the institution confirms the workflow and data permissions.
