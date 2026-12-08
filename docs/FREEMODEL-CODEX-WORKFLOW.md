# FreeModel + Codex CLI + VS Code workflow

This repository is one of three independent projects. Use a separate VS Code window/worktree and feature branch per repository.

## Provider configuration
FreeModel's Codex CLI integration uses the OpenAI Responses API:
- Base URL: https://freemodel.in/v1
- API wire format: responses
- Environment variable name: FREEMODEL_API_KEY
- Model: choose an exact current model ID from GET https://freemodel.in/v1/models; verify it supports tool calling before using it.

Keep the API key outside this repository. Never place it in config files committed to GitHub, source code, terminal transcripts, issues, or pull requests. The Codex user config belongs in %USERPROFILE%\.codex\config.toml, not in this repo.

Example Codex provider block (select a currently available model ID):
```toml
model = "YOUR_CURRENT_FREEMODEL_MODEL_ID"
model_provider = "freemodel"

[model_providers.freemodel]
name = "FreeModel"
base_url = "https://freemodel.in/v1"
env_key = "FREEMODEL_API_KEY"
wire_api = "responses"
```

## Agent loop
1. ChatGPT defines scope and can inspect GitHub state.
2. Codex CLI (launched from this repository in VS Code terminal) inspects, edits, and tests locally.
3. Codex works on a feature branch; commit and push only after review.
4. Open a PR; ChatGPT reviews the diff and CI results.
5. Merge/deploy only after explicit human approval.

## Required safeguards
- Start with git status, branch, and recent commit inspection.
- Do not overwrite or discard uncommitted changes.
- Do not access production secrets or databases for ordinary code tasks.
- Do not merge, force-push, deploy, run destructive commands, or change secrets without explicit approval.
- Never mix changes between the three project repositories.
