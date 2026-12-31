# PromptCarry

**Start in Codex. Pick up in Claude Code. Finish in Antigravity.**

Save a named, encrypted project summary before you hit a usage limit. Resume by name in another local assistant. PromptCarry finds the original folder, checks large files in place and brings back the decisions, failed tests and next steps.

| Save in Codex | Resume in Claude Code or Antigravity |
| --- | --- |
| `$promptcarry save "Orbit"` | `/promptcarry resume "Orbit"` |

Want to edit a separate copy and bring the changes back? See [Temporary round trip](#temporary-round-trip).

## Install from chat

Paste this into a coding assistant that can read GitHub and run commands **on your computer**.

```text
Install https://github.com/durgeshunde/PromptCarry for Codex, Claude Code and Antigravity on this computer. Verify all three installations.
```

The assistant may need permission to run the installer and write to your personal skill folders. Opening the link in a browser only shows this page. A cloud workspace installs into its own environment. Start a new session after installation.

## Install from a terminal

Use Git and a supported release of Node.js (minimum 18.20). Run this in a directory where you want a new `PromptCarry` folder. For an upgrade from 0.2.x, close old sessions first and read the migration note below.

```sh
git clone --depth 1 https://github.com/durgeshunde/PromptCarry.git PromptCarry && node PromptCarry/promptcarry.cjs install
```

Already downloaded the project? From its root, run `node promptcarry.cjs install`. To upgrade an existing clean clone, run `git pull --ff-only && node promptcarry.cjs install` inside it. See [installation instructions for coding assistants](AGENTS.md) for verification steps.

PromptCarry requires no npm dependencies, account or daemon. Each AI client uses its own normal sign-in and usage allowance. Start a fresh session in each client. The installer copies itself and a SKILL.md into each default personal skill directory.

| Client | Personal skill folder | Command |
| --- | --- | --- |
| Codex | `~/.agents/skills/promptcarry` | `$promptcarry` |
| Claude Code | `~/.claude/skills/promptcarry` | `/promptcarry` |
| Google Antigravity App, IDE and CLI | `~/.gemini/config/skills/promptcarry` | `/promptcarry` |

**Upgrading from 0.2.x** — Finish active saves and quit old sessions first. Run the command above without a client name. It replaces the managed helpers and encrypts existing revisions in place. Wait for the migration report before restarting your clients. Do not run older downloaded helpers again. They can still write plaintext. If you have important older checkpoints, make a protected backup before upgrading.

For a fresh installation of only one client, append `codex`, `claude` or `antigravity`. The installer refuses to replace unrelated or locally edited skills and rejects redirected skill directories. It stages updates before replacing managed files and tries to restore them on a write error. Use a local filesystem that supports hard links. PromptCarry serializes installs and removals with an empty lock directory. If an interrupted installer leaves `~/.promptcarry-install.lock`, confirm no installer is running and inspect any backup folders before removing that empty directory.

## Temporary round trip

Use this when you want to try edits in a separate folder and bring them back later. Update **all participating clients to 0.5.0 or later** and start fresh sessions after upgrading. Use a dedicated, trusted project folder on the same computer under the same OS user. Save open files to disk and pause other writers before each step.

| Where | Paste in chat | What happens |
| --- | --- | --- |
| Codex in your project | `$promptcarry send "Orbit" to Antigravity using a temporary copy` | Save a summary and make one editable copy of eligible files. |
| Antigravity in any folder | `/promptcarry receive "Orbit" and continue` | Load the summary and work inside the temporary folder. |
| Antigravity when finished | `/promptcarry return "Orbit" to Codex` | Submit an updated summary and a list of changes. Stop editing the copy. |
| Original Codex chat | `$promptcarry receive "Orbit" and continue` | Check for conflicts, import changes, verify, save the new revision and clean up the temporary copy. |

Repeat with the same name. Claude Code also works in either role. The client must be able to run the local helper and access the selected folder. Client names route operations within your account. They do not restrict other programs running as you. The original chat needs a new request to receive the latest work. PromptCarry cannot rewrite conversation history or refresh unsaved editor tabs. Reload stale buffers before editing.

**What gets copied** — Regular files under the project root, including untracked files and potentially Git-ignored files. The helper skips privately tracked GGUF models even with large copies enabled. It also skips Git metadata, symlinks, multiply linked files, common dependency and cache directories, .env files and several common credential filenames. It omits empty directories. It does not scan file contents for secrets. Check your project before sending. The summary and transfer journal are encrypted. The editable files under `~/.promptcarry/transfers/work-*` are ordinary unencrypted files in a private folder. Normal backups and other programs with access may retain them. Cleanup removes the working copy and journal after successful import. Small encrypted checkpoint revisions remain available.

**Storage** — The default skips individual files over 64 MiB and stops at 1 GiB total or 25,000 files. Check the skipped counts. Use the shared folder below for multi-gigabyte models. If you explicitly request large copies, `--include-large` on send lifts both byte limits. File count and journal size limits still apply. The helper requests a filesystem clone when supported. Budget for a full copy and staging space, even with cloning. Verification reads file contents and can take time.

**Return safety** — The helper compares file contents and permissions against the initial copy. It applies updates and additions, preserves unrelated edits and requires a list of intentional removals. A rename counts as a deletion and an addition. Review changes before receiving and keep the original Git branch checked out. Each replacement is staged separately. The whole import is not atomic. Keep backups of important work. Do not run builds or other writers during import. New excluded files or links in the copy block return. Preserve them separately before retrying.

### Commands and recovery

Use an installed helper with `node` and its absolute path. For example, the operation after that path can be `transfer-status "Orbit"`. The client names are `codex`, `antigravity` and `claude`.

- `send --from codex --to antigravity` accepts a full [save document](example.json) on stdin from the original folder. To reuse an existing linked revision from any folder, supply only `{"project":"Orbit","base":1}` with the actual current revision. If copying fails after a save, check `status` before retrying. The saved revision may already exist.
- `receive --as antigravity "Orbit"` locates the working copy. Repeating it during the outbound phase returns the same folder. Use the reported workingDirectory for every edit.
- `return --from antigravity` takes an updated save document on stdin. Set base to the received revision. List any intentional removals in an additional field such as `"deleted":["old.txt"]`. Optional artifacts add tracking for outputs in the copy. Existing tracking is retained and changed ordinary artifacts are refreshed on import.
- `transfer-status "Orbit"` reports the phase, counts and up to 100 submitted changes. Only one transfer can be active for a project. Normal saves and shared-folder resume are paused during it.
- `receive --as codex "Orbit"` imports the ready return. A conflict detected during preflight leaves both versions in place. Review the two versions locally before resolving. For late edits before import, use `reopen --as antigravity "Orbit"` and submit the return again. For an interrupted import or cleanup, check status and retry the same receive after resolving the cause. An interrupted process may leave a lock. Only remove the indicated empty lock directory after confirming no operation is running.
- `cancel --as codex "Orbit"` removes an unchanged outbound copy. A modified copy must be returned. Finish a transfer before uninstalling. Uninstall retains transfer data.

## Shared-folder handoff

**1 · Codex** — While you still have enough usage for one turn, type

```text
$promptcarry save this project as "Orbit"
```

The assistant writes the goal, progress, decisions, relevant file paths, checks and failures, blockers, constraints and next steps. Look for a confirmed revision before switching.

**2 · Claude Code or Antigravity** — Start in any folder on the same computer under the same OS user. To review without editing, type

```text
/promptcarry access project "Orbit"
```

Or go straight to work with

```text
/promptcarry resume "Orbit" and continue from the first unfinished step
```

**3 · Pass it on** — After a fix in Claude Code, type `/promptcarry save "Orbit"`. In Antigravity, type `/promptcarry resume "Orbit" and continue`. Save in Antigravity with `/promptcarry save "Orbit"`, then return to Codex with `$promptcarry resume "Orbit" and continue`.

**Antigravity discovery** — Open a new conversation. In the CLI, use `/skills reload` and check `/skills` if PromptCarry is missing. Check for higher-priority skills with the same name. The [shared personal folder](https://antigravity.google/docs/skills/) covers the local App, IDE and CLI. Separate remote machines and cloud sessions cannot access your local saves automatically.

Use `/promptcarry list` or `$promptcarry history "Orbit"` to find a save. Names accept spaces and Unicode. Matching ignores case and normalizes repeated spaces.

## Resume from another folder

Version 0.4 records the original folder in an encrypted local link when you save. A named resume can start in an unrelated workspace under the same OS account. The helper checks the path and directory identity, then reports the verified `workingDirectory`. The skill tells the client to use it for subsequent tools. The client may need permission for that folder. A CLI subprocess cannot change its parent shell or silently grant IDE access.

**Existing projects** — A checkpoint from 0.3.x contains only a folder fingerprint. In the original project folder, ask the updated client to `link "Orbit" with PromptCarry` once, or run the following with your installed helper.

```sh
node "$HOME/.agents/skills/promptcarry/promptcarry.cjs" link "Orbit"
```

Linking checks the original folder and leaves revision history intact. A fresh save there also links the project. New saves skip automatic linking in a home directory or filesystem root. Checkpoints predating directory identity checks need a fresh save. A moved, replaced or redirected folder stops resume. PromptCarry never searches your disk for a similarly named folder.

**Repairing a 0.4.0 link** — If saving succeeded but linking reported a possible secret on an ordinary dated directory, upgrade all clients to 0.4.1 or later. Run the same `link` command above in the original folder, then try `resume` from a different folder. This leaves the saved revision and its tracked files untouched. A file omitted from a previous save needs a new revision to appear in the artifact list. Include the existing paths as well as the new file.

**Round trip** — From another folder, run the installed helper with `resume "Orbit"`. Work in the returned directory. Save from that directory normally. If your terminal remains elsewhere after working in the verified folder, `save --original --from claude` accepts the same JSON on stdin. Supply the revision you resumed as `base`. This option requires a linked project. It never imports the current folder into the project. Every client can resume the new revision.

## Large models and generated files

In shared-folder mode all clients work on the same local files, including untracked outputs. Save changes to disk first. Unsaved editor buffers and files inside remote runtimes are outside the handoff. Add important regular files to the optional `artifacts` array in a save, or ask the assistant to include them.

```json
{
  "artifacts": ["outputs/model.safetensors", "reports/eval.json"]
}
```

These are project-relative paths with forward slashes. Include this field alongside the regular save fields for ordinary paths. The helper records size and modification time for up to 128 files without reading their contents. A resume reports `metadata-match`, `changed`, `missing` or `unavailable`. This quick check can miss edits with the same size and timestamp. Artifact tracking alone never copies, versions or restores files. Omitting the field preserves the previous baseline. Supply an updated list to refresh ordinary paths, or an empty array to clear all tracking. Keep secrets out of file names and exclude symlinks. Version 0.4.1 checks path components individually for opaque tokens and recognizes structured model filenames. Known credential patterns remain blocked. Keep long paths in `artifacts` and use short descriptions in the handoff text.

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
pc="$HOME/.agents/skills/promptcarry/promptcarry.cjs"
node "$pc" bind-env "Orbit" SERVICE_API_KEY -- node scripts/check.js
```

The encrypted binding is separate from the checkpoint. A resume reports only whether a binding exists. To run the exact task from another client, explicitly request it with the same program and arguments. The helper verifies the original folder and starts the task there. In a fresh terminal, set `pc` again or use the installed helper's full path.

```sh
node "$pc" run-bound "Orbit" -- node scripts/check.js
```

- Only bind trusted programs and projects. Use `node` or an absolute executable path. Select 1–16 variable names ending in `_KEY`, `_TOKEN`, `_SECRET` or `_PASSWORD`. The values are a snapshot. Rotation requires binding again.
- The executable path and arguments must match. A direct project-relative JS, Python, TypeScript, Ruby or shell script in the first argument is also checked by content hash. Check dependencies, interpreters and configuration yourself. A bound program can read the selected credentials, write logs, make network calls and incur charges. Run only commands you trust and authorize.
- The helper supplies the selected variables and a small set of OS variables. It starts the program without a shell and suppresses its stdin, stdout and stderr. Use noninteractive tasks that write safe results to project files. PromptCarry reports success or failure. It never starts bound tasks on save, resume or installation.
- Run `node "$pc" unbind-env "Orbit"` to remove a binding before replacing it. Removing it does not revoke the provider key or erase backups. Uninstalling the skill leaves vault data and bindings intact.


## What travels

Each save is a self-contained summary written by the current assistant and capped at 64 KiB of compact JSON. Include each field once. Use UTF-8. The helper records the Git branch, commit, a workspace fingerprint, and whether it detected tracked edits or untracked files. Git checks are best effort. Ignored files and edits inside submodules are outside this check. PromptCarry uses the Git working tree root or, outside Git, the current folder. It checks the path and, for new saves, a fingerprint of the directory identity. Old saves have only the path check until you save a fresh revision.

- The CLI commands `access`, `load` and ordinary `save` stay in the current workspace and stop on a mismatch. Use `resume` to follow a verified folder link.
- For an intentional cross-folder review, run `node promptcarry.cjs review-elsewhere "Orbit"` locally. This prints the checkpoint. Use a new name when starting a separate project in the new folder.
- The check helps prevent mix-ups. After the helper unlocks the vault, list, history and status can display project names and revision summaries.
- Each save names the base revision. Only one simultaneous save can publish a given next revision. Older revisions stay available. A cleanup warning after a successful save means a private temporary copy may remain. Check status before retrying.

## When a client cannot unlock a checkpoint

Update all managed clients together with `node promptcarry.cjs install` from the updated checkout, then start new sessions. A migrated vault stays locked during the update. Older helpers may reject revisions with artifact metadata.

For a normal resume, ask the assistant to resume the named project. The helper checks the working folder before returning the checkpoint. A separate status or diagnostic call is unnecessary. If the client asks for permission, review the exact command and project. A permission grant for one command may not apply to the next one.

For troubleshooting, run the installed helper's **read-only** diagnostic in your local terminal. This example uses Antigravity on macOS.

```sh
node "$HOME/.gemini/config/skills/promptcarry/promptcarry.cjs" doctor
```

For Codex or Claude Code, substitute the corresponding folder from the table above. The check compares the existing key with the vault's key identifier. It does not create a key, read checkpoint contents or print project names. It can trigger the system's normal Keychain prompt. Share only the result code when reporting problems.

| Result | Next step |
| --- | --- |
| `PC_UNLOCK_OK` | This process can unlock the vault. Run `status` for the project in its original folder. If only the client fails, check its account, home directory and local permission prompts. |
| `PC_NO_VAULT` | No initialized vault is visible here. Check that you are on the original computer under the original user. |
| `PC_KEYCHAIN_ACCESS` or `PC_STORAGE_ACCESS` | If the client offers an approval prompt, review the specific read command. Keep the sandbox enabled. |
| `PC_KEYCHAIN_DENIED`, `PC_KEYCHAIN_CANCELLED` or `PC_KEYCHAIN_TIMEOUT` | Resolve the prompt locally before trying again. |
| `PC_KEYCHAIN_NOT_VISIBLE` | A sandbox can hide a valid macOS Keychain item. In 0.3.1 this was `PC_KEYCHAIN_NOT_FOUND`. If prompted, approve the same requested read once. If it still fails, compare the diagnostic in Terminal under the same account. Never reset the key based on this result alone. |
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

This tool cannot see account quotas, recover messages outside the assistant's visible context, or operate once the client has stopped responding. Save early. Shared-folder mode leaves working files in place. Temporary mode copies eligible files. Neither mode copies full chat histories. Keep the original working tree and its untracked files available. Skills are local to the machine and OS account. Hosted chat websites cannot read this directory on their own.

## Encryption and key recovery

The helper encrypts the entire record in memory using AES-256-GCM, a random 32-byte vault key, a fresh random 12-byte nonce per revision and a 16-byte authentication tag. The format, project directory and revision number are authenticated. The files under `~/.promptcarry/projects` retain the old `.json` suffix for compatibility with directory listings. Their contents are binary. Filesystem observers can still see hashes of project names, revision counts, sizes and timestamps. Guessable names can be matched to their hashes. File deletion and rollback of a whole vault are outside the protection provided here.

- **macOS** uses the Keychain item with service `org.promptcarry.v1` and account `promptcarry`. The helper sends the generated key to the system security tool on stdin. It will not fall back to a file if Keychain access fails.
- **Other systems** use a separate key file at `~/.promptcarry-keys/v1`. On Unix the helper checks ownership and requires private permissions on the directory and file. On Windows, restrict access using your account permissions. A copy of the whole home directory can include both the key and the data.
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
node promptcarry.cjs resume "Orbit"
node promptcarry.cjs access "Orbit"
node promptcarry.cjs history "Orbit"
node promptcarry.cjs access "Orbit" 1
```

To make a manual checkpoint from the source checkout, run `node promptcarry.cjs save < example.json` in a POSIX shell. Set base to the current revision for subsequent saves. The example uses a separate project. Use the same project folder when reading the example.

## Remove

Run `node promptcarry.cjs uninstall` to remove all managed skills, or `node promptcarry.cjs uninstall antigravity` to remove only Antigravity. Checkpoints are retained. The encryption key, encrypted folder links and any local credential bindings are also retained. Each project folder contains all its revisions. Avoid deleting any key or checkpoint file unless you have verified your backups and intend to lose access to that data.

## Development

Run `node --test test.cjs` with Git and Node installed. Tests use temporary home directories and separate processes. The macOS Keychain protocol test uses a stub. No model calls, real Keychain entries or credentials are needed. The installed helpers work offline after deleting the original download. To uninstall later, run an installed copy with the uninstall command.
