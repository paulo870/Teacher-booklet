ACADEMIA POLIGLOTA TEACHERS ACADEMY — VIDEO LIBRARY

The Academic Coordinator records and adds the official tutorial videos here.
Suggested short-video naming convention:
  01-teaching-platform-overview.mp4
  02-student-book-and-activity-book.mp4
  03-audio-video-and-whiteboard.mp4
  04-practice-interactive-practice-challenges.mp4
  05-microsoft-teams-login-and-meetings.mp4
  06-microsoft-teams-screen-sharing-and-class-tools.mp4
  07-lesson-planning-and-course-delivery.mp4
  08-class-records-attendance-and-reports.mp4

For each video, add a `video` object to the relevant lesson in js/content.js:
  "video": {
    "title": "Teaching platform overview",
    "url": "assets/videos/01-teaching-platform-overview.mp4",
    "description": "Official Academia Poliglota tutorial."
  }

The lesson page renders the player and records a watched event when playback reaches the end.
Keep videos compressed and reasonably small. GitHub blocks individual files over 100 MB; avoid committing student personal data, student faces, grades or private class details. Only the Academic Coordinator should publish official videos.

Each video should be accompanied in its lesson by written steps, key reminders, common mistakes and a short knowledge check. Add the final approved video files to this folder through GitHub.
