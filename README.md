# sai-project-tracker

Traffic-light tracker for student issue assignments across the `s-and-ai-ru-2`, `s-and-ai-ru-4`, and `s-and-ai-ru-6` GitHub orgs.

- Live: https://jashanpreetsingh-newton.github.io/sai-project-tracker/
- Input: `data/assignments.csv` (one row per student per task).
- Output: `data/tracker.json` (assignments joined with PR status from GitHub).
- UI: React + Vite + shadcn/ui on GitHub Pages. No server.



## One-command publish

```sh
# .env must contain GITHUB_TOKEN=...
npm run deploy
```

This fetches the latest PR/issue status, commits `data/tracker.json`, pushes, and runs the **Publish** GitHub Action (build + GitHub Pages).

## How it runs

- `Publish` workflow: every 15 minutes, on push to `main`, or via `npm run deploy` / Actions → Publish → Run workflow. Fetches data, builds the UI (with `tracker.json` baked into `dist/data/`), deploys Pages.
- Anyone logged in to GitHub can refresh: the Refresh button opens a pre-filled `Refresh data` issue; submitting it starts Publish. Limited to once every 15 minutes.
- Local `npm run dev` serves `data/tracker.json` from disk.

## Commits per day

- The Activity tab shows a bar chart of commits per day across the tracked repos.
- Students push to their own forks, so the count is the commits inside pull requests (open, merged or closed) to the org repos.
- Each commit is counted once, on its author date in IST. Merge commits are excluded.
- The chart starts at `COMMITS_SINCE` in `scripts/fetch-data.mjs`.
- Commits that are pushed to a fork but not yet in a PR are not visible to the tracker.

## Status rules

- Green (`merged`): linked PR is merged.
- Yellow (`open`): linked PR is open.
- Red (`none`): no PR, or only closed-unmerged PRs (recorded with state `closed`).
- A PR is linked to an issue by a closing reference in its body (`Resolves s-and-ai-ru-2/<repo>#7`, `Fixes #7`, or the issue URL).
- Fallback: Task ID in the PR branch name (`R01-T002`, `feature/R01-T002`, …), looked up in `assignments.csv` for that repo.
- Several PRs on one issue: merged beats open beats closed.

## Local dev

```sh
npm install
echo 'GITHUB_TOKEN=ghp_xxx' > .env   # once; gitignored
npm run fetch-data                   # rewrite data/tracker.json
npm run dev                          # UI reads local data/tracker.json
npm run deploy                       # fetch + push + GitHub Pages
```

- `ONLY_REPOS=s-and-ai-ru-4/Bash-Oneliner npm run fetch-data` limits the fetch (also accepts bare repo names).
- First-time Pages: repo Settings → Pages → Source = **GitHub Actions** (or run `npm run deploy` after enabling).

## Updating assignments

1. Export the student/task sheet tabs, or rebuild `data/assignments.csv` from the assignment Google Sheet.
2. Columns: `Enrollment No,Student Name,Batch,Lab Batch,Org Repository,Task No,Task ID,Task,Issue URL`.
3. `Org Repository` must be `owner/repo` (e.g. `s-and-ai-ru-2/AlgoScope`) so repos with the same name in different orgs stay distinct.
4. `Task` (issue title) may be left blank; `fetch-data` fills titles from the GitHub Issues API when it runs.
5. Commit and push, then run the `Fetch data` workflow.

## GitHub API limits

- Requests time out after 20s and retry up to 4 times with backoff (1s, 2s, 4s).
- Repos are fetched 5 at a time with a 500ms pause between batches.
- On a rate limit the script waits for the reset if it is under 2 minutes, otherwise it fails and keeps the old `tracker.json`.
- Without `GITHUB_TOKEN` the limit is 60 requests an hour, which is less than one full run.
- The default Actions `GITHUB_TOKEN` only sees public repos (and this tracker repo). If the student orgs are private, set a PAT with `repo` access as a repository secret and point the workflow at it.
- Tune the constants at the top of `scripts/fetch-data.mjs`.
