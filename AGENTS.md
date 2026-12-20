# Agent instructions

Read `docs/TECHNOLOGY-STANDARDS.md` before making implementation or architecture decisions.

- Treat its catalogue as a reference; choose only technologies justified by this project's needs.
- Inspect existing code and preserve established architecture, content, data, APIs, and user workflows.
- Prefer secure, accessible, responsive, performant, maintainable, incremental changes.
- Work on a dedicated feature branch and preserve unrelated changes.
- Never commit secrets, credentials, tokens, or private user data.
- Ask before destructive/irreversible changes, production migrations, authentication/payment changes, merging to the default branch, or deployment.
- Run relevant tests and report actual results; do not claim unverified success.

## Desktop / Remote execution
- Follow `docs/REMOTE-DESKTOP-AUTOMATION.md` whenever a Desktop Commander device is available.
- Confirm the target device is online and preserve existing local work before any command.
- Automatically run only safe, task-authorized inspection and project checks; ask before destructive, privileged, production, deployment, merge, or default-branch actions.
- GitHub instructions do not wake or connect a PC; do not claim background execution unless a connected runner/device actually performed it.
