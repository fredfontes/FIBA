---
name: fiba-git-release
description: >-
  Use this skill whenever the user asks to commit, push, or publish changes of the FIBA project to GitHub
  (https://github.com/fredfontes/FIBA.git). Enforces using the economical flash_lite subagent, keeping
  Google Drive (H:\) strictly read-only during git operations, and creating a sequential 0.0x backup branch
  on every push to main.
---

# FIBA Git Release & Backup Workflow (Google Drive Safe)

## Mandatory Policies
- **Always delegate** Git commit/push operations to a subagent invoked with `Model: "flash_lite"` (most economical model).
- **NEVER run `git pull --rebase`, `git reset`, `git checkout`, or `Remove-Item` inside `H:\Meu Drive\PROJETOS\FIBA`!** Google Drive locks `.git` and syncs temporary checkout deletions to Trash.
- Always stage and push from a clean local mirror outside Google Drive (`C:\Users\conta\fiba_git_stage`), copying files FROM `H:\Meu Drive\PROJETOS\FIBA` in read-only mode.

## Steps
1. Ensure local staging repo exists at `C:\Users\conta\fiba_git_stage` (if not, `git clone https://github.com/fredfontes/FIBA.git C:\Users\conta\fiba_git_stage`; if it exists, `git -C C:\Users\conta\fiba_git_stage fetch origin; git -C C:\Users\conta\fiba_git_stage checkout main; git -C C:\Users\conta\fiba_git_stage pull --ff-only origin main`).
2. Check existing remote branches on `origin` (`git -C C:\Users\conta\fiba_git_stage ls-remote --heads origin`) to find the highest `0.0x` backup branch (e.g., `0.01`, `0.02`). Increment by `0.01` (zero-padded to 2 decimal places, starting at `0.01` if none exists).
3. Sync project files read-only from `H:\Meu Drive\PROJETOS\FIBA` to `C:\Users\conta\fiba_git_stage` using `robocopy "H:\Meu Drive\PROJETOS\FIBA" "C:\Users\conta\fiba_git_stage" /MIR /XD ".git" "fiba_temp" "node_modules" /XF "CNAME"`. (Never delete or modify anything in `H:\`!)
4. Stage and commit on `main` in `C:\Users\conta\fiba_git_stage`: `git -C C:\Users\conta\fiba_git_stage add -A; git -C C:\Users\conta\fiba_git_stage commit -m "<mensagem>"`.
5. Push `main` to `origin`: `git -C C:\Users\conta\fiba_git_stage push origin main`.
6. Create/update the sequential backup branch at `main` and push it: `git -C C:\Users\conta\fiba_git_stage branch -f <0.0x> main; git -C C:\Users\conta\fiba_git_stage push origin <0.0x>`.
7. **Mandatory Verification:** Run `git -C C:\Users\conta\fiba_git_stage ls-remote --heads origin` and confirm that BOTH `refs/heads/main` and `refs/heads/<0.0x>` point to the exact same commit hash before reporting success.

## Windows Notes
- Shell is Windows PowerShell 5.1: use `;` instead of `&&` or `||`.
- `robocopy` returns exit codes `0–7` on success (`>= 8` is an error).
- Run Git network commands with `BypassSandbox: true`.
