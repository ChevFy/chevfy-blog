---
name: git
description: Git workflow for this repo — commit, branch, and open PRs under the ChevFy identity. Use whenever committing, branching, pushing, or opening a pull request in chevfy-blog. Enforces no Co-Authored-By lines and the repo's commit style.
---

# git (chevfy-blog)

All git work in this repo runs under **ChevFy's identity only**. Claude is never
credited. Follow this every time you commit, branch, push, or open a PR.

## Identity

- Commits must appear under **ChevFy** (`git config user.name` → `ChevFy`,
  `user.email` → `koonchevychpai123@gmail.com`). These are already set locally —
  do not change them, and do not pass `--author`.
- **Never** add a `Co-Authored-By:` line (no `Co-Authored-By: Claude`, none at
  all). No "Generated with Claude Code" footer. The commit body is ChevFy's words
  only.

## Commit style

Match the existing history — Conventional Commit prefix, lowercase, imperative,
Thai or English body as fits the change:

```
<type>: <short summary>
```

- Types seen in this repo: `feat`, `fix`, `docs` (add `chore`, `refactor`,
  `test`, `style` as needed).
- Subject ≤ ~60 chars, no trailing period.
- Add a body only when the *why* isn't obvious from the subject. Wrap at ~72.

Examples (real repo log):
```
feat: add post detail pages + remove /tags throughout
fix: use useSyncExternalStore for dark mode toggle to fix hydration mismatch
docs: add CLAUDE.md with architecture and dev guidance
```

## Before committing

1. Only commit/push when the user asks.
2. If on `main`, branch first (`git switch -c <type>/<slug>`) unless the user
   says commit to main directly.
3. Stage intentionally — review `git status` + `git diff`; don't blind `git add -A`
   if unrelated changes are present.
4. Keep commits atomic — one logical change each.

## Commit command

Use a HEREDOC so the body formats correctly and no co-author line sneaks in:

```bash
git commit -m "$(cat <<'EOF'
feat: <summary>

<optional body — why, not what>
EOF
)"
```

Do **not** append any `Co-Authored-By` trailer.

## Pull requests

- Use `gh pr create`. Title = same Conventional style as commits.
- PR body: short **Summary** + **Test plan** (lint/build/E2E as relevant —
  see CLAUDE.md commands). ChevFy's voice.
- **No** "Generated with Claude Code" footer in the PR body either.

## Guardrails

- `git rebase -i` / `git add -i` are not supported in this environment — avoid
  interactive flags.
- Never force-push `main`. Never rewrite published history without the user
  asking.
