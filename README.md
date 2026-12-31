# <img src="docs/icon.webp" width="76" height="76" align="center" alt=""> PromptCarry

Running low on Codex usage? Save your place and keep working in Antigravity or Claude Code. When you switch back, your original chat can pick up the latest changes.

![Illustrated handoff. Codex saves a failing timezone test. Antigravity continues in the same folder, fixes the test and saves. Codex reads the new revision.](docs/handoff.gif)

**One local project folder.** PromptCarry saves an encrypted summary and a verified folder link. Your code, uncommitted changes and large models stay in place.

## Install

Paste this into a coding assistant that can run commands on your computer.

```text
Install https://github.com/durgeshunde/PromptCarry for Codex, Claude Code and Antigravity on this computer. Verify all three installations.
```

Prefer a terminal? Use Git and Node.js 18.20 or newer.

**macOS / Linux (Terminal):**

```sh
git clone --depth 1 https://github.com/durgeshunde/PromptCarry.git PromptCarry && node PromptCarry/promptcarry.cjs install
```

**Windows (PowerShell):**

```powershell
git clone --depth 1 https://github.com/durgeshunde/PromptCarry.git PromptCarry
if ($LASTEXITCODE -eq 0) { node .\PromptCarry\promptcarry.cjs install }
```

Check `git --version` and `node --version` first. Run locally under your normal OS account, not in a cloud sandbox. No administrator access or npm install is needed.

On Windows PowerShell, from the clean checkout, use `git pull --ff-only` followed by `if ($LASTEXITCODE -eq 0) { node .\promptcarry.cjs install }` instead of the Bash `&&` command.

Start fresh chats after installation. Already installed? Run `git pull --ff-only && node promptcarry.cjs install` from your clean checkout. [Check upgrade instructions first](docs/guide.md#install-from-a-terminal) if you have an unfinished 0.5.0 transfer or older plaintext saves.

## Try a round trip

Save while you still have enough usage for one more turn. Replace Orbit with your project name.

| Where | Paste in chat |
| --- | --- |
| Codex in the project folder | `$promptcarry save "Orbit"` |
| Antigravity in any local folder | `/promptcarry continue "Orbit"` |
| Antigravity after your edits | `/promptcarry save "Orbit"` |
| The original Codex conversation | `$promptcarry continue "Orbit"` |

Claude Code uses the same prompts as Antigravity. Wait for the saved revision before switching. The next client gets your goal, decisions, changed files, checks, blockers and next steps. You can also ask for `/promptcarry access "Orbit"` to read a recap.

## What stays local?

- Use the same computer and OS account. Clients may request permission to open the linked folder or unlock the vault.
- Edits happen directly in your working tree. Save open buffers first and use version control or backups for recovery. Checkpoints contain summaries and optional file metadata.
- The helper runs offline with no npm dependencies. Loading a summary into a cloud assistant can share its contents with that provider. Keep secrets out of handoffs.

## What's new in 0.6.2

Renamed a tracked file? Ask the assistant to save the rename. It can update just that path while keeping the rest of the tracked files intact. [See the rename example](docs/guide.md#rename-a-tracked-file).

[Full guide](docs/guide.md) · [Keychain troubleshooting](docs/guide.md#when-a-client-cannot-unlock-a-checkpoint) · [Encryption and recovery](docs/guide.md#encryption-and-key-recovery) · [Installer instructions](AGENTS.md) · [Changelog](CHANGELOG.md)
