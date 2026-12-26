# Academy content and migrations

## Academy versioning preserves completed lessons

Keep lesson IDs and order stable; review pre-rewrite completions from `learning_paths.legacy_content` using `legacy_until`, and never rewrite existing attempt snapshots, because the player's history must stay intact.
Require the optional `learning_start.p_personal` capability for personal games (default false) and scope their images to the authenticated owner and the chapter's species when defined, because older native players cannot render the new formats.
