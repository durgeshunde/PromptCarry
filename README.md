# <img src="docs/icon.webp" width="76" height="76" align="center" alt=""> PromptCarry

Running low on Codex usage? Save your place and keep working in Antigravity or Claude Code. When you switch back, your original chat can pick up the latest changes.

![Illustrated handoff. Codex saves a failing timezone test. Antigravity continues in the same folder, fixes the test and saves. Codex reads the new revision.](docs/handoff.gif)

**One local project folder.** PromptCarry saves an encrypted summary and a verified folder link. Your code, uncommitted changes and large models stay in place.

## Install

Paste this into a coding assistant with terminal access **on the computer where you use your AI clients**.

```text
Install or update https://github.com/durgeshunde/PromptCarry on this computer.
Read AGENTS.md first. Detect my OS and shell, then install and verify the
personal skills for Codex, Claude Code and Antigravity. Report each result.
Leave my project files alone.
```

**Already installed?** [Update your installed copies](docs/guide.md#update-promptcarry) to get the latest instructions.

### Install from a terminal

Check `git --version` and `node --version` first. You need Git and Node.js 18.20 or newer. Use your normal account. No administrator access or npm install is needed.

For a fresh install, start outside your project in a folder where `PromptCarry` does not already exist. Choose one block.

**MacBook / macOS or Linux — Terminal (zsh or Bash)**

```sh
git clone --depth 1 https://github.com/durgeshunde/PromptCarry.git PromptCarry && node PromptCarry/promptcarry.cjs install
```

**Windows — PowerShell with Windows Node.js**

```powershell
git clone --depth 1 https://github.com/durgeshunde/PromptCarry.git PromptCarry
if ($LASTEXITCODE -eq 0) {
  node .\PromptCarry\promptcarry.cjs install
  if ($LASTEXITCODE -ne 0) { throw 'Install failed' }
} else { throw 'Clone failed' }
```

Start a fresh chat in each client after installation. Keep all clients under the same OS account. Windows and WSL have separate home folders.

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
