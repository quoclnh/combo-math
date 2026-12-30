# Project memory

## Product intent & audience

- "Math Quest" — a math practice web app with a teacher-to-student flow.
- Teachers manage a question bank; students configure and run practice sessions.
- All data (question bank, personal records, session history) persists locally in the browser — no backend/auth; account-free single-device usage.

## Brand personality & voice

- Polished, game-style feel ("Math Quest") — playful but production-quality, not cookie-cutter.
- UI text supports Vietnamese; user-facing copy is localized.

## Visual design & UX direction

- Game-inspired aesthetic: progress tracking, streak indicators, scoring feedback, hints, retries, mistakes log.
- Distinct screen phases: teacher question management → student setup (difficulty, category order, question count, scoring rules) → interactive gameplay → detailed results report.
- Fully responsive; visual behavior to be verified in preview since live interaction wasn't available during build.
- Lucide icons used throughout.

## Decisions, constraints & rationale

- Stack: Vite + React, JSX, Tailwind CSS, lucide-react; no additional UI/icon packages installed.
- Imports use the `@/` path alias per global instructions (see `.agents/prompt`).
- Five exercise types implemented: multiple choice, matching, missing answers, true/false, sorting.
- Scoring model: streak-based points, hints (not free — counted), retry allowed only on first wrong attempt (edge cases fixed during build).
- Question bank supports create, edit, duplicate, delete, search, import, and export.
- Browser persistence chosen over a backend to keep the app self-contained.
- Quality gates passed: TypeScript, production build, code style (removed unused starter imports).

## Open questions & assumptions

- Exact specs/UI designs were referenced but not stored here; treat them as authoritative for feature details.
- Persistence is device-local — no sync across devices or users; acceptable for now, may need a backend later.
- Vietnamese localization scope/completeness unverified beyond implementation claim.
- Visual/gameplay behavior should be validated manually in the preview.