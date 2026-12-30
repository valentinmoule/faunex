# Academy content and migrations

## Academy versioning preserves completed lessons

Keep lesson IDs and order stable; review pre-rewrite completions from `learning_paths.legacy_content` using `legacy_until`, and never rewrite existing attempt snapshots, because the player's history must stay intact.
Require the optional `learning_start.p_personal` capability for personal games (default false) and scope their images to the authenticated owner and the chapter's species when defined, because older native players cannot render the new formats.

## New chapters are appended and loaded through the staging table

Author them as modules under `chapters_2027/`, build with `build.py`, COPY the JSON into `academy_content_staging` and merge it with one guarded UPDATE, because appending keeps every lesson ID and order stable and the content is too large for inline SQL.

## The chapter chest shares one SQL file with its test

`chapter-chest.sql` is the file the migration applied and the one `learningChapterChest.test.ts` loads; a chest is keyed by its chapter's first lesson ID, so that ID must never change.
