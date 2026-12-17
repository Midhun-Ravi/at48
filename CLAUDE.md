# @48 - Claude Code rules

Read and follow AGENTS.md first. It is the base rulebook for this repo:
@AGENTS.md

The rules below are additions from the Product Owner. Where they are stricter than AGENTS.md, they win.

## Never touch without explicit, scoped approval
- The logo
- src/engine
- src/utils/tripShare.ts (share-URL behaviour)
- public/images
- src/tests/fixtures (golden fixtures are never re-recorded to make a failing replay pass)
- Existing activities in src/data/destinations.ts
Keep all existing routes and URL params working (old budget links, old share links, old expand param). Never rename activity ids.

## Branch and git
- Current work stays on feat/visual-polish (draft PR #7) unless told otherwise. One scoped commit per task; show git show --stat afterwards.
- Never push, merge or deploy. Midhun pushes himself. Never ask for or use GitHub credentials.

## Working style
- Plan-only requests end with "Waiting for approval." Stop at each approval gate.
- No copy changes without approval. Approved strings are used exactly as given. Any other new user-visible string: stop and ask.
- Always report what is unverified (real phones, WebKit/iOS Safari, anything not run).

## Tests
- Any edit to an existing test needs the full diff (no "..." gaps) shown BEFORE running, plus a mutation proof for guards.
- Every new test file is pasted in full BEFORE it is run. New tests go in new files.
- Mutation proofs: show the failing output, restore, then prove git diff is clean.

## Curated place data (suggested stops)
- Use the narrowest agreed hours window and say "hours not confirmed" when sources conflict. Use the higher recent fee for budgets and show both figures in the text.
- Only High or Medium confidence places are suggestible. Split-day temples use the morning window only.
- Out-of-town travel = the larger of OSRM x 1.2 and a second source. Never put website names or unsourced numbers in user-facing text.

## Windows and scratch files
- Use npm.cmd in commands: npm.cmd test -- --run, npm.cmd run test:engine:offline, npm.cmd run build.
- Scratch scripts, research, screenshots and replay dumps go ONLY in C:\Users\midhu\Downloads\at48-project-windows\at48-shots-originals\ , never inside the repo.
- Mysuru golden replay: node scripts/verify-p65-trip-goldens.mjs --dump <name>, compared with the out-of-repo baseline mysuru-v2-replay\live-flows.json. Ooty and Mysuru parity is proven against a git worktree of an earlier commit created OUTSIDE the repo.
- Protected-paths check must be empty: git diff -- src/engine src/utils/tripShare.ts public/images src/tests/fixtures

## Known backlog (do not fix silently)
Golden fixture re-record (needs approval); Abbey Falls cost, Raja's Seat hours/fee and Nandi temple opening time in destinations.ts; evening suggestions (Brindavan fountain, Palace Light and Sound); photo compression; feelings chips; budget input hiding.
