# Desktop / Remote Agent Execution Policy — HTET KABAR

## Purpose
Prepare this repository for safe continuation from the user's authorized Desktop Commander / Remote Desktop connection. This document is an execution contract, not a background connection or a remote-control service.

## When a Desktop Remote device becomes available
At the beginning of the next authorized agent session:
1. Call the Desktop Commander device listing and confirm the intended computer is **Online**. Never assume an offline device is reachable.
2. If more than one device is online, ask the user to identify the intended computer; do not guess based on stale device IDs.
3. Inspect the device OS, allowed directories, shell, and active sessions before acting.
4. Locate the user's existing checkout; do not clone over, reset, clean, or overwrite an existing working directory.
5. Inspect repository, branch, and working-tree status. Preserve all uncommitted and untracked user work.
6. Fetch remote refs and compare local and remote state before pulling or switching branches.
7. Continue only on a task-specific feature branch. The expected integration base is `main`; never work directly on the default/stable branch.
8. Run read-only inspection first, then safe project checks (existing lint, typecheck, tests, build) using the repository's documented package manager and lockfile.
9. Report exact commands, changed files, test outcomes, blockers, and whether work remains local or has been pushed.

## Safe automatic actions
Once the user has authorized the task and the device is online, an agent may automatically:
- inspect files, git status, branches, logs, and project configuration;
- fetch remote refs and inspect diffs;
- run existing non-destructive lint, typecheck, test, and build commands;
- make additive changes on a feature branch that directly implement the user's stated task;
- create a reviewable pull request when repository permissions allow.

## Actions requiring explicit confirmation
Do not automatically:
- delete, reset, clean, overwrite, or bulk-move user files;
- install system software, change OS/security settings, or elevate privileges;
- expose local services to the public internet or configure tunnels;
- change secrets, environment variables, authentication, payment, production data, or database schemas;
- run production migrations, deploy, publish releases, merge PRs, or push directly to the default branch;
- run scripts whose behavior has not been inspected.

## Connection and trigger limitations
- GitHub repository instructions cannot wake a powered-off computer, establish a Desktop Commander connection, or execute commands on a user's PC.
- Desktop Commander must be installed, signed in, and connected; the target device must be online and authorized.
- These instructions are applied when an agent session can access the connected device. They do not create a persistent watcher or guarantee an immediate background run when the device reconnects.
- A true unattended GitHub-triggered desktop runner requires the user to install and register a self-hosted GitHub Actions runner on the intended computer, keep it online, and configure repository permissions/secrets. Do not install/register such a runner or enable unattended workflows without explicit user approval and a security review.

## Project protection
Preserve this repository's existing architecture, content, data, secrets, and project-specific rules in `AGENTS.md` and `docs/TECHNOLOGY-STANDARDS.md`. Prefer reversible, incremental changes. Keep generated artifacts and local secrets out of Git.
