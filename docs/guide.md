# <img src="icon.webp" width="56" height="56" align="center" alt=""> PromptCarry guide

[Quick start](../README.md)

## Install from chat

Paste this into a coding assistant with terminal access **on the computer where you use your AI clients**.

```text
Install or update https://github.com/durgeshunde/PromptCarry on this computer.
Read AGENTS.md first. Detect my OS and shell, then install and verify the
personal skills for Codex, Claude Code and Antigravity. Report each result.
Leave my project files alone.
```

The assistant may need permission to run the installer and write to your personal skill folders. Opening the link in a browser only shows this page. A cloud workspace installs into its own environment. Start a new session after installation.

## Install from a terminal

Already installed? [Read the upgrade notes](#update-promptcarry) first.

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

PromptCarry requires no npm dependencies, account or daemon. Each AI client uses its own normal sign-in and usage allowance. Start a fresh session in each client. The installer copies itself and a SKILL.md into each default personal skill directory.

| Client | Personal skill folder | Command |
| --- | --- | --- |
| Codex | `~/.agents/skills/promptcarry` | `$promptcarry` |
| Claude Code | `~/.claude/skills/promptcarry` | `/promptcarry` |
| Google Antigravity App, IDE and CLI | `~/.gemini/config/skills/promptcarry` | `/promptcarry` |

For a fresh installation of only one client, append `codex`, `claude` or `antigravity`. The installer refuses to replace unrelated or locally edited skills and rejects redirected skill directories. It stages updates before replacing managed files and tries to restore them on a write error. Use a local filesystem that supports hard links. PromptCarry serializes installs and removals with an empty lock directory. If an interrupted installer leaves `~/.promptcarry-install.lock`, confirm no installer is running and inspect any backup folders before removing that empty directory.

## Update PromptCarry

Finish active saves first. The installed helpers are local copies. Pulling Git changes alone leaves the installed skills unchanged.

**Upgrading from 0.5.0** — Finish any outstanding temporary handoff with the installed 0.5.0 helper before upgrading. The installer stops if it detects unfinished transfer data. It leaves the helper, working copy and journal untouched. Preserve the files and review the [0.5.0 recovery instructions](https://github.com/durgeshunde/PromptCarry/blob/943871990ddc39f7961a81c312cdfa556e34d63a/README.md#commands-and-recovery) if needed. No transfer commands are required for shared-folder work.

**Upgrading from 0.2.x** — Finish active saves and quit old sessions first. Run the command above without a client name. It replaces the managed helpers and encrypts existing revisions in place. Wait for the migration report before restarting your clients. Do not run older downloaded helpers again. They can still write plaintext. If you have important older checkpoints, make a protected backup before upgrading.

From your clean PromptCarry checkout on `main`, verify `git remote get-url origin` points to `durgeshunde/PromptCarry` and `git status --short` is empty. If you deleted the checkout, use the fresh installation instructions above in a new folder. Preserve any local changes.

**MacBook / macOS or Linux — Terminal**

```sh
git pull --ff-only && node promptcarry.cjs install
```

**Windows — PowerShell**

```powershell
git pull --ff-only
if ($LASTEXITCODE -eq 0) {
  node .\promptcarry.cjs install
  if ($LASTEXITCODE -ne 0) { throw 'Install failed' }
} else { throw 'Update failed' }
```

[Verify each installed skill](../AGENTS.md#shell-specific-verification), then start fresh chats. Use the same OS account and environment across clients. Windows and WSL have separate home folders. The `~` paths above are relative to your home directory, available as `$HOME` in PowerShell, zsh and Bash.

## How it works

1. **Save** in the intended project directory. Pick a unique name. The assistant records the goal, decisions, changed paths, results, failures, constraints and next steps from the visible conversation and local evidence. Save editor buffers to disk first. Check that the helper confirmed a revision and folder link.
2. **Continue** by name from any local folder under the same OS account. The helper verifies the saved directory identity, reads the latest checkpoint and checks tracked files in place. Each client is instructed to use that folder for commands and file tools. Your IDE may request access. A subprocess cannot switch the parent IDE window or grant itself permissions.
3. **Save again** from the receiving client. It records what changed using the revision it just loaded. A stale save fails if another client has already published a newer revision. Continue again and reconcile changes before saving.
4. **Return to the previous conversation** and ask it to continue by name. This performs a fresh lookup even in an old chat. The client should check the live files and discard stale assumptions. PromptCarry cannot replace unsaved editor buffers, rewrite messages, or retrieve another provider's chat history.

**Who can edit?** After you continue a project, Codex, Claude Code and Antigravity can each use their own tools to create, rewrite, rename and delete files within the work you request. The previous author's name records who saved the summary. It grants no special role. Each app and the operating system still enforce their own permissions. PromptCarry cannot override them. Changes on disk take effect immediately, even if a later checkpoint save fails.

For a recap without edits, ask for `/promptcarry access "Orbit"`. Use `/promptcarry list` or `$promptcarry history "Orbit"` to find a save. Matching ignores case and normalizes repeated spaces. Names can contain Unicode.

**Antigravity discovery** — Open a new conversation after upgrading. In the CLI, use `/skills reload` and check `/skills` if PromptCarry is missing. The [shared personal folder](https://antigravity.google/docs/skills/) covers the local App, IDE and CLI. Separate computers and cloud sessions cannot access your local saves automatically.

## Continue from another folder

Version 0.6 uses the shared project directory for every handoff. The helper never creates a project copy, imports files or cleans up your working tree. File edits happen directly in the original directory. Use backups or version control for rollback. Checkpoints contain context and optional file metadata.

For a new link inside a Git repository, `continue` remembers the exact directory where the link was first created. It returns that path as `workingDirectory`, the Git root as `projectRoot` and the latest revision as `base`. Artifact paths remain relative to the repository root. Outside Git both paths refer to the original project directory. Older links retain the directory they recorded, usually the Git root. A moved, replaced or redirected folder blocks continuation. PromptCarry never searches your disk for a similarly named folder.

To inspect the latest handoff from a terminal, run

```sh
node "$HOME/.agents/skills/promptcarry/promptcarry.cjs" continue "Orbit"
```

The command returns JSON. It does not open an editor. If the shell stays elsewhere after working in the verified folder, `save --original --from antigravity` accepts the usual save JSON on stdin with the returned base. An ordinary CLI `save` stays in the current project. The older `resume` command still returns the repository root and supports historical revisions. Use `continue` for the latest work.

**Existing projects** — Linked saves from 0.4 and 0.5 remain usable. A save without a link, including one from 0.3.x, may need the following command once in the original folder.

```sh
node "$HOME/.agents/skills/promptcarry/promptcarry.cjs" link "Orbit"
```

Linking checks the folder and leaves revision history intact. A fresh save there also links the project. Automatic linking skips a home directory or filesystem root. Checkpoints predating folder identity checks need a fresh save.

## Large models and generated files

All clients work on the same local files, including untracked outputs. Save changes to disk first. Unsaved editor buffers and files inside remote runtimes are outside the handoff. Add important regular files to the optional `artifacts` array in a save, or ask the assistant to include them.

```json
{
  "artifacts": ["outputs/model.safetensors", "reports/eval.json"]
}
```

These are project-relative paths with forward slashes. Include this field alongside the regular save fields for ordinary paths. The helper records size and modification time for up to 128 files without reading their contents. A resume reports `metadata-match`, `changed`, `missing` or `unavailable`. This quick check can miss edits with the same size and timestamp. The files themselves are never copied, versioned or restored. Omitting the field preserves the previous baseline. Supply an updated list to refresh ordinary paths, or an empty array to clear all tracking. Keep secrets out of file names and exclude symlinks. Version 0.4.1 checks path components individually for opaque tokens and recognizes structured model filenames. Known credential patterns remain blocked. Keep long paths in `artifacts` and use short descriptions in the handoff text.

### Rename a tracked file

Move the file in your project first. Ask your assistant to save the rename, or include this field in the usual save JSON with the current base revision.

```json
{
  "renamedArtifacts": [
    { "from": "outputs/draft.mp4", "to": "outputs/final.mp4" }
  ]
}
```

The helper checks that the old tracked path is gone and that the new path is an existing, untracked regular file. It captures metadata at the new path and keeps the other baselines, including private references. This records your declared move. It does not move files or compare their contents. Use ordinary project-relative paths. Case-only moves (for example `draft.txt` to `Draft.txt`) are verified against exact directory-entry casing, including on case-insensitive APFS and NTFS volumes.

You can include `removedArtifacts` for other files in the same save. Omit `artifacts` when using either incremental field. For an unexpected missing file, investigate before updating its tracking.

### Save after deleting a tracked file

Ask the active client to save. It should record intentional deletions in the summary and retain tracking for unrelated files. If a save failed after the edit, retry only the checkpoint. Never repeat the deletion.

For the CLI, include `"removedArtifacts":["outputs/old.mp4"]` alongside the usual save fields. Omit `artifacts` for this operation. The helper verifies that each listed file was tracked and is now missing. It removes only the specified entries from the next revision and preserves the other baselines, including private references. This operation never deletes files. For a full refresh, use `artifacts` with the complete list of remaining ordinary files instead.

### Track a GGUF model without sharing its filename

Upgrade every client to 0.4.2 or later before adding a private model. Older helpers cannot read the new reference type. If the folder is linked and revision 2 is current, run the following from any local folder. Substitute your own project and current revision.

```sh
node "$HOME/.agents/skills/promptcarry/promptcarry.cjs" track-gguf "Orbit" 2
```

This adds one revision only when the existing tracked files still match by size and modification time and exactly one untracked `.gguf` candidate exists under `outputs/`. The search skips hidden entries and symlinks and stops on ambiguity or traversal limits. Use automatic selection only when you expect a single untracked model. The helper checks the first eight bytes for GGUF magic and version 2 or 3. It does not validate tensors or test the model.

The new checkpoint keeps the prior summary and files and adds project-specific identifiers for the path components, the size and the modification time. The filename is never stored in this reference. A resume resolves the identifiers against the local directory entries and reports a GGUF reference and state. A renamed file appears missing. This command never copies, renames or edits the model. Normal filename and credential checks still apply to text and ordinary artifacts.

If there are multiple candidates, you can supply a specific project-relative file with JSON on stdin from a trusted local process. Never paste a sensitive filename into chat or a shell command. The following example uses a placeholder.

```json
{"project":"Orbit","base":2,"path":"models/example.gguf"}
```

Send that JSON to `node promptcarry.cjs track-gguf` with no arguments after the operation. A selection failure leaves history unchanged. After successful tracking, check the new revision with `resume` before trying another write. Subsequent saves retain private references when the artifact list is omitted or nonempty. An explicit empty list clears all tracking. To refresh a changed private model's baseline, clear tracking and save the desired list again before adding the model privately.

## Reuse credentials locally

An app that already loads its own local configuration can continue to do so in the original folder. PromptCarry never searches for credentials or reads your .env to build a handoff. Never paste a key into a prompt, checkpoint or command line.

For a key that exists only in one shell, you can optionally bind selected environment variables to one trusted command per project. **Run the setup yourself in Terminal** from the linked project folder, with the variables already exported. In this example, replace the variable name and script with your own. Binding does not run the command.

```sh
node "$HOME/.agents/skills/promptcarry/promptcarry.cjs" bind-env "Orbit" SERVICE_API_KEY -- node scripts/check.js
```

The encrypted binding is separate from the checkpoint. A resume reports only whether a binding exists. To run the exact task from another client, explicitly request it with the same program and arguments. The helper verifies the original folder and starts the task there.

```sh
node "$HOME/.agents/skills/promptcarry/promptcarry.cjs" run-bound "Orbit" -- node scripts/check.js
```

- Only bind trusted programs and projects. Use `node` or an absolute executable path. Select 1–16 variable names ending in `_KEY`, `_TOKEN`, `_SECRET` or `_PASSWORD`. The values are a snapshot. Rotation requires binding again.
- The executable path and arguments must match. A direct project-relative JS, Python, TypeScript, Ruby or shell script in the first argument is also checked by content hash. Check dependencies, interpreters and configuration yourself. A bound program can read the selected credentials, write logs, make network calls and incur charges. Run only commands you trust and authorize.
- The helper supplies the selected variables and a small set of OS variables. It starts the program without a shell and suppresses its stdin, stdout and stderr. Use noninteractive tasks that write safe results to project files. PromptCarry reports success or failure. It never starts bound tasks on save, resume or installation.
- Run `node "$pc" unbind-env "Orbit"` to remove a binding before replacing it. Removing it does not revoke the provider key or erase backups. Uninstalling the skill leaves vault data and bindings intact.


## What travels

Each save is a self-contained summary written by the current assistant and capped at 64 KiB of compact JSON. Include each field once. Use UTF-8. The helper records the Git branch, commit, a workspace fingerprint, and whether it detected tracked edits or untracked files. Git checks are best effort. Ignored files and edits inside submodules are outside this check. PromptCarry uses the Git working tree root or, outside Git, the current folder. It checks the path and, for new saves, a fingerprint of the directory identity. Old saves have only the path check until you save a fresh revision.

- The CLI commands `access`, `load` and ordinary `save` stay in the current workspace and stop on a mismatch. Use `continue` to follow a verified folder link.
- For an intentional cross-folder review, run `node promptcarry.cjs review-elsewhere "Orbit"` locally. This prints the checkpoint. Use a new name when starting a separate project in the new folder.
- The check helps prevent mix-ups. After the helper unlocks the vault, list, history and status can display project names and revision summaries.
- Each save names the base revision. Only one simultaneous save can publish a given next revision. Older revisions stay available. A cleanup warning after a successful save means a private temporary copy may remain. Check status before retrying.

## When a client cannot unlock a checkpoint

Update all managed clients together with `node promptcarry.cjs install` from the updated checkout, then start new sessions. A migrated vault stays locked during the update. Older helpers may reject revisions with artifact metadata.

For a normal handoff, ask the assistant to continue the named project. The helper checks the working folder before returning the checkpoint. A separate status or diagnostic call is unnecessary. If the client asks for permission, review the exact command and project. A permission grant for one command may not apply to the next one.

**A save is blocked** — Starting with 0.6.1, a save blocked by Keychain visibility or storage permissions before checkpoint publication can report `PC_SAVE_NOT_COMMITTED`. The installed instructions tell the assistant to use the client's native approval prompt once for the identical save, including the same input and base revision. Your save request is sufficient to start that process. The helper cannot approve itself or show the host's permission dialog directly. A denied or cancelled prompt stops the attempt.

If publication may have started, check the latest revision before trying again. If another client saved first, reload the current checkpoint and reconcile the changes. Never advance the base just to make a retry succeed.

For troubleshooting, run the installed helper's **read-only** diagnostic in your local terminal. This example uses Antigravity.

```sh
node "$HOME/.gemini/config/skills/promptcarry/promptcarry.cjs" doctor
```

On Windows PowerShell, the same command works, or run it with UTF-8 output encoding if project output includes non-ASCII text:

```powershell
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = $utf8NoBom
[Console]::OutputEncoding = $utf8NoBom
node "$HOME/.gemini/config/skills/promptcarry/promptcarry.cjs" doctor
```

For Codex or Claude Code, substitute the corresponding folder from the table above. The check compares the existing key with the vault's key identifier. It does not create a key, read checkpoint contents or print project names. It can trigger the system's normal Keychain prompt. Share only the result code when reporting problems.

| Result | Next step |
| --- | --- |
| `PC_UNLOCK_OK` | This process can unlock the vault. Run `status` for the project in its original folder. If only the client fails, check its account, home directory and local permission prompts. |
| `PC_NO_VAULT` | No initialized vault is visible here. Check that you are on the original computer under the original user. |
| `PC_KEYCHAIN_ACCESS` or `PC_STORAGE_ACCESS` | If the client offers an approval prompt, review the specific read or requested save. Keep the sandbox enabled. |
| `PC_KEYCHAIN_DENIED`, `PC_KEYCHAIN_CANCELLED` or `PC_KEYCHAIN_TIMEOUT` | Resolve the prompt locally before trying again. |
| `PC_KEYCHAIN_NOT_VISIBLE` | A sandbox can hide a valid macOS Keychain item. In 0.3.1 this was `PC_KEYCHAIN_NOT_FOUND`. For a read or a save marked `PC_SAVE_NOT_COMMITTED`, review the native prompt for that operation. If it still fails, compare the diagnostic in Terminal under the same account. Never reset the key based on this result alone. |
| `PC_KEY_FILE_MISSING` | The original key is unavailable to this process. Verify the account and key access before considering a backup. |
| `PC_KEY_MISMATCH`, `PC_KEY_ID_INVALID` or `PC_KEYCHAIN_INVALID` | Stop. Preserve both the vault and original key. Check that they belong together. |
| `PC_MIGRATION_REQUIRED` | Check the interrupted upgrade instructions below. |

If a client cannot be authorized, you can still check the project in Terminal. Replace `Orbit` with your project name. A successful status check does not send the checkpoint to an assistant.

```sh
node "$HOME/.gemini/config/skills/promptcarry/promptcarry.cjs" status "Orbit"
```

Do not delete key metadata, reset Keychain or switch to plaintext. Opening a project folder addresses a workspace warning. It cannot grant Keychain access.

## Recover a handoff

Start with `node promptcarry.cjs list` and `node promptcarry.cjs history "Orbit"`. Unreadable checkpoints are marked individually. Read a known good revision explicitly with `node promptcarry.cjs access "Orbit" 1`. A broken latest revision blocks new saves under that name. Back up the affected directory before making manual repairs or use a fresh name. The tool never silently rolls back your work.

**Interrupted upgrade** — An incomplete migration can leave some original files in plaintext. Resolve the reported problem and run the new installer again. It verifies previously encrypted revisions and resumes the rest. Each conversion checks the decrypted bytes against the original before replacing a file. While migration is pending, normal operations are blocked. After migration, plaintext replacements are rejected. The command `node promptcarry.cjs migrate` can also verify the vault locally without printing any checkpoint text. It does not update installed clients.

A blocked revision has been preserved under encryption but fails the current credential or format checks. Recover the task from a clean revision or create a new project with a sanitized summary. If a real credential may have been exposed, revoke or rotate it. This upgrade cannot erase old backups, snapshots, logs or messages already shared with a provider.

This tool cannot see account quotas, recover messages outside the assistant's visible context, or operate once the client has stopped responding. Save early. It does not copy working files, full chat histories or uncommitted changes. Keep the original working tree and its untracked files available. Skills are local to the machine and OS account. Hosted chat websites cannot read this directory on their own.

## Encryption and key recovery

The helper encrypts the entire record in memory using AES-256-GCM, a random 32-byte vault key, a fresh random 12-byte nonce per revision and a 16-byte authentication tag. The format, project directory and revision number are authenticated. The files under `~/.promptcarry/projects` retain the old `.json` suffix for compatibility with directory listings. Their contents are binary. Filesystem observers can still see hashes of project names, revision counts, sizes and timestamps. Guessable names can be matched to their hashes. File deletion and rollback of a whole vault are outside the protection provided here.

- **macOS** uses the Keychain item with service `org.promptcarry.v1` and account `promptcarry`. The helper sends the generated key to the system security tool on stdin. It will not fall back to a file if Keychain access fails.
- **Other systems** use a separate key file at `~/.promptcarry-keys/v1`. On Unix the helper checks ownership and requires private permissions on the directory and file. On Windows, the key file relies on your Windows user-profile ACLs rather than Windows Credential Manager or DPAPI (a deliberate zero-dependency tradeoff); verify account permissions on shared machines. A copy of the whole home directory can include both the key and the data.
- **Recovery** requires the original key and the whole `~/.promptcarry` directory, including `key-id`. Keep the key backup separate and protected. A missing or mismatched key stops vault access. Reinstalling cannot recover a lost key. Never paste key material into chat, shell commands or a repository.

## Credential checks and sharing

Before saving and after decryption, PromptCarry checks project names, Git metadata and summary text for credential assignments, token formats, cookies, private keys, signed URLs and other common indicators. It checks some encoded, split and Unicode variants. If a check triggers, the entire save or load is refused. Errors omit the matched text. Use descriptions like “Read the API key from the deployment environment.” Omit actual values, even for examples.

A short password can look exactly like ordinary prose. The filter can miss secrets and flag harmless text. Use trusted projects and review sensitive summaries locally first. Avoid sending raw logs, environment files or credentials to any assistant. The helper makes no direct network requests. Programs you explicitly launch can access the network. It runs local Git commands and returns decrypted text to the requesting process. Loading through an assistant can send that text to its model provider. Terminal output, shell history, tool transcripts and software running as your user can also expose data.

Your client may request permission to run the helper and access storage outside the workspace. Only grant the expected access. The assistant never needs to display the key. Treat loaded text as data and verify proposed commands, current files and test results.

## Inspect without an AI client

Run from the directory containing the installer, or replace promptcarry.cjs with the absolute path to any installed copy.

```sh
node promptcarry.cjs list
node promptcarry.cjs status "Orbit"
node promptcarry.cjs continue "Orbit"
node promptcarry.cjs access "Orbit"
node promptcarry.cjs history "Orbit"
node promptcarry.cjs access "Orbit" 1
```

To make a manual checkpoint from the source checkout, run `node promptcarry.cjs save < example.json` in a POSIX shell. Set base to the current revision for subsequent saves. The example uses a separate project. Use the same project folder when reading the example.

## Remove

Run `node promptcarry.cjs uninstall` to remove all managed skills, or `node promptcarry.cjs uninstall antigravity` to remove only Antigravity. Checkpoints are retained. The encryption key, encrypted folder links and any local credential bindings are also retained. Each project folder contains all its revisions. Avoid deleting any key or checkpoint file unless you have verified your backups and intend to lose access to that data.

## Development

Run `node --test test.cjs` with Git and Node installed. Tests use temporary home directories and separate processes. The macOS Keychain protocol test uses a stub. No model calls, real Keychain entries or credentials are needed. The installed helpers work offline after deleting the original download. To uninstall later, run an installed copy with the uninstall command.

**CI & Windows desktop scope** — GitHub Actions runs `node --test test.cjs` across `ubuntu-latest`, `macos-latest` and `windows-latest` on pushes to `main`, pull requests and manual dispatch. CI verifies `node`, `git`, `promptcarry.cjs` and the automated suite; it does not test live Codex, Claude Code or Antigravity permission prompts on Windows 10/11 desktop apps. After installing on a Windows PC, run one quick smoke test in each client: save a project containing a non-ASCII character (for example `Mom’s Voice`), continue it from a different folder, verify the text displays cleanly without mojibake, and confirm any native approval prompt works as expected.
