# Lessons learned (what happened -> the rule)

Moved out of CLAUDE.md: read with `node tools/q.mjs doc lessons`. Add a line when a mistake teaches a rule.

## Lessons
- A script rewrote files with LF and turned a 140-line change into a 4,800-line diff -> keep existing line endings and check `git diff --stat` before committing.
- `git commit -am` skipped a new file and it was not pushed -> use `git add -A` and check `git status` after committing.
- An unclear "continue" can be read as a new feature -> restate unclear words first (section 2a).
- A name with an apostrophe broke an inline button -> escape with `escapeHtml`/`jsAttr`.
- The Worker used to trust `role`/`agentId` from the request body -> identity comes only from the verified token; a new action needs an access rule in `routeAction` and a denied-case test.
<add a line here whenever something goes wrong>
