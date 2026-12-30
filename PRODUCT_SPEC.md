# Build a Gamified Math Practice Web App for Grade 5 Students

## 1. Project Overview

Build a responsive, interactive web application called **Math Quest — The Streak Challenge**, designed for a Grade 5 Vietnamese student practicing mathematics during online tutoring sessions.

The student will open the app on their own device and share their screen with the teacher during a video call.

**Important: Do not integrate AI or any AI APIs.** The teacher will manually create all questions, correct answers, hints, explanations, difficulty levels, and exercise categories. The application only needs to display the content, validate answers, calculate scores, manage streaks, and generate a session report.

Build a functional application using React with TypeScript, Tailwind CSS, and Convex.

## 2. User Roles and Workflow

There are two roles:

- **Teacher:** Prepares questions, configures exercise categories (game type), difficulties, sets correct answers.
- **Student:** Selects a difficulty level for each exercise category, arrange exercise categories, completes the assigned questions, uses hints strategically, earns points, and tries to beat their personal records.

For the initial version, a separate login system is not required. Provide a simple way (2 separate paths for example) for the teacher to enter or edit questions before a session and for the student to start practicing.

## 3. Teacher-Managed Question Bank

All questions must be manually authored by the teacher. Do not automatically generate questions.

Each question should support the following fields:

- Question text.
- Optional image.
- Exercise category.
- Difficulty level: Easy, Medium, or Hard.
- Correct answer.
- Optional accepted alternative answers.

The supported exercise categories are:

- Multiple-choice
- Match the pairs using clickable pairs
- Missing number/text puzzle by typing numeric or text answer
- True or false
- Number sorting challenge using clickable card

For numeric answers, support decimal numbers using either a comma or a period as the decimal separator. Trim unnecessary spaces and validate answers consistently. Text is case-insensitive.

The teacher should be able to:

- Import and export the question bank using JSON.
- Create, edit, duplicate, and delete questions.
- Organize questions into exercise categories.
- Prepare a set of questions for a particular lesson.

Use a simple, understandable data structure so that questions can be edited easily.

## 4. Difficulty Selection and Exercise Order

Before starting a session, the student can select one of three difficulty levels:

- **Easy:** Base difficulty multiplier ×1.
- **Medium:** Base difficulty multiplier ×1.5.
- **Hard:** Base difficulty multiplier ×2.

The teacher should configure which questions are assigned to which difficulty level and which categories.

The student can rearrange the order of exercise categories using up/down buttons, without skipping any categories.

## 5. Core Gameplay

Display one question at a time.

The main practice screen should include:

- Current question and category.
- Question number and total question count.
- Progress bar.
- Selected difficulty.
- Answer input or answer choices.
- Submit Answer button (excluding true/false and multiple-choice questions).
- Hint button and the remaining hint count.
- Next Question button.
- Current score.
- Current correct-answer streak.
- Number of mistakes.

After submitting an answer, lock the answer field until the student proceeds to the next question. Do not allow repeated submissions to earn additional points.

When the student answers, show whether the answer is correct and the points earned.

## 6. Scoring System

The scoring system must reward both difficulty and consecutive correct answers.

Use the following example configuration, making the values easy for the teacher to change later:

**Base points by difficulty: base point** (10 points) × **multiplier**

- Easy: 10 points.
- Medium: 15 points.
- Hard: 20 points.

**Streak multiplier:**

- 0–1 consecutive correct answers: ×1.
- 2–3 consecutive correct answers: ×1.2.
- 4–5 consecutive correct answers: ×1.4.
- 6-7 consecutive correct answers: ×1.6.&#x20;
- 8–9 consecutive correct answers: ×1.8.
- 10 or more consecutive correct answers: ×2.

Calculate points for a scored correct answer using:

`Earned Points = Base Points × Difficulty Multiplier × Streak Multiplier`

Round the final result to the nearest whole number.

The streak multiplier should be based on the streak after the current correct answer is counted. For example, if the student has answered one question correctly and answers the next one correctly, the second answer earns points with a streak multiplier of ×1.2.

### Incorrect Answers

- An incorrect answer on a scored question resets the current streak to zero.
- Never deduct points that the student has already earned.
- Count and record the mistake.
- The student can retry an incorrect answer at most once before the correct answer is shown and move on, but the score and the streak will not be recovered, even if the retry answer is correct.

## 7. Daily Hint System

Each student receives **two free hints per session**.

A hint does not display anything. It is just a tool for scoring. Actual hints will be provided in the meeting room.

Rules:

- The first two hints used each day are free.
- A question using either of the first two daily hints can still earn its normal points.
- A wrong answer to a question using one of the first two hints resets the streak under the normal incorrect-answer rules.
- From the third hint onward, any question on which a hint is used becomes an unscored question and 10 points will be deducted from the score.
- An unscored question awards zero points regardless of whether the student answers correctly.
- Using a hint on a question must not increase the streak if the answer is correct, and must reset the streak if the answer is incorrect.
- Allow at most one hint per question.

## 8. Session Setup

Before the student begins, show a setup screen with:

- Session title.
- Difficulty selection.
- Assigned exercise categories.
- Ability to rearrange category order.
- Number of questions per category.
- A summary of the scoring and hint rules.
- Start Session button.

## 9. Results and Session Report

At the end of a session, show a motivating summary containing:

- Total points earned in the session.
- Number and percentage of correct answers first attempts overall.
- Best streak.
- Number of hints used.
- Points earned by exercise category.
- Accuracy by exercise category.
- A button to show question-by-question history.
- Correct answers.

## 10. Progress and Personal Records

Track the following globally:

- Best score.
- Longest streak.
- Total questions completed.
- First-attempt accuracy.
- Total hints used.
- Historical session reports.

Display personal records on the setup screen to motivate the student to improve.

## 11. UI and Visual Design

Create a polished, friendly, game-like interface appropriate for a Grade 5 student.

Visual direction:

- Bright, playful, modern design.
- Purple and indigo as primary colors, with gold accents for achievements.
- Clear typography that supports Vietnamese, and large, easy-to-read questions but still reserve appropriate whitespace for eyes to rest.
- Rounded cards, subtle shadows, progress indicators, and small animations.
- Friendly icons and encouraging feedback.
- Avoid an overly childish appearance; the interface should feel like a real game.
- Responsive design for desktop-first. Mobile and tablet will be supported later.
- Support Vietnamese content, including Vietnamese diacritics and decimal commas.

The student gameplay screen should prioritize the question and answer input. Keep the score and streak visible without distracting the student.

## 12. Technical Requirements

For the initial prototype:

- Use a simple web stack suitable for rapid development.
- Use Convex as the real-time backend database for questions, lesson settings, daily hints, personal records, and session history (with local storage fallback when `VITE_CONVEX_URL` is not configured).
- Do not integrate AI APIs, external AI services, or automatic question generation.
- Keep question data, scoring logic, hint logic, and UI components separate.
- Make scoring rules configurable rather than hard-coded throughout the UI.
- Include basic input validation and error handling.
- Ensure the app works after refreshing the page.
- Keep the project easy to extend with teacher accounts and multi-device synchronization in the future.

**Implementation priority:** Build a working end-to-end prototype first: teacher question editor → session setup → student gameplay → automatic scoring → results report. Once this flow works reliably, improve the visual design and add optional features.
