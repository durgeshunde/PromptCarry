# Installing PromptCarry for a user

Use this procedure when the user asks to install or upgrade PromptCarry. A request to read or review a link does not authorize installation.

1. Confirm you have a local shell on the intended computer. A remote sandbox cannot install into the user's personal desktop apps. If you only have a remote shell, give the user the terminal command in the [README](README.md).
2. Use a supported Node.js release (at least 18.20). If you only have the repository URL, clone https://github.com/durgeshunde/PromptCarry.git into a fresh temporary directory. For upgrades, follow the [OS-specific update steps](docs/guide.md#update-promptcarry) in a trusted clean main checkout. If unavailable, use a fresh clone. Never pull inside an unrelated project. Avoid modifying the user's current project. Inspect the installer before executing it.
3. Explain that installation writes personal skills and upgrades older local checkpoints to encrypted storage. Finish active saves and any 0.5.0 temporary transfers before upgrading. On PC_LEGACY_TRANSFER preserve the pending work and follow the recovery guidance in docs/guide.md. Respect the local client's permission prompts. No elevated privileges, package installation, API credentials or background services are needed.
4. From the checkout root run `node promptcarry.cjs install` once. Use a client argument only if the user explicitly requests a single client. If the command fails, report the error and stop. Preserve locally modified skills, keys and checkpoints.
5. For each requested client, check that both `SKILL.md` and `promptcarry.cjs` exist in its folder below. Run each installed helper with `--version` and compare with `node promptcarry.cjs --version` in the checkout. Verification never needs to list projects, access a saved checkpoint or display keys.
6. Report the clients and versions verified, including migration warnings. Ask the user to start a fresh session. Explain that 0.3.x projects need a one-time link in their original folder to resume from elsewhere. Never link a project or configure credential bindings during installation. Show the matching save and continue prompts from the README. Do not save or load real data just to test installation.

| Client | Personal skill folder |
| --- | --- |
| Codex | `~/.agents/skills/promptcarry` |
| Claude Code | `~/.claude/skills/promptcarry` |
| Google Antigravity | `~/.gemini/config/skills/promptcarry` |

For development, run `node --test test.cjs`. The suite uses isolated temporary home directories.

## Shell-specific verification

Before installing, check `git --version` and run `node -p "process.platform + ' ' + process.version"`. Match `win32` to Windows PowerShell, `darwin` to macOS and `linux` to Linux. Confirm the running shell and user home match the target desktop clients. WSL installs into Linux. On macOS/Linux use Terminal (Bash or Zsh); on Windows use PowerShell, not Bash heredocs or Windows PowerShell 5.1 `&&`. Follow the matching [clone](README.md#install-from-a-terminal) or [update](docs/guide.md#update-promptcarry) commands. Stop on a failed clone or pull.

Windows PowerShell verification (from the checkout):

```powershell
$expected = node .\promptcarry.cjs --version
if ($LASTEXITCODE -ne 0) { throw 'Source version check failed' }
foreach ($folder in @('.agents/skills/promptcarry', '.claude/skills/promptcarry', '.gemini/config/skills/promptcarry')) {
  $dir = Join-Path $HOME $folder
  if (!(Test-Path -LiteralPath (Join-Path $dir 'SKILL.md') -PathType Leaf)) { throw "Missing skill: $dir" }
  $helper = Join-Path $dir 'promptcarry.cjs'
  if (!(Test-Path -LiteralPath $helper -PathType Leaf)) { throw "Missing helper: $dir" }
  if ((Get-FileHash -LiteralPath $helper).Hash -ne (Get-FileHash -LiteralPath .\promptcarry.cjs).Hash) { throw "Helper mismatch: $dir" }
  $actual = node $helper --version
  if ($LASTEXITCODE -ne 0 -or $actual -ne $expected) { throw "Version check failed: $dir" }
  Write-Output "$folder : $actual"
}
```

**macOS and Linux verification** from the checkout

```sh
(
  set -eu
  expected=$(node promptcarry.cjs --version)
  for folder in .agents .claude .gemini/config; do
    dir="$HOME/$folder/skills/promptcarry"
    test -f "$dir/SKILL.md"
    cmp promptcarry.cjs "$dir/promptcarry.cjs"
    actual=$(node "$dir/promptcarry.cjs" --version)
    test "$actual" = "$expected"
    echo "$folder $actual"
  done
)
```

For a single-client install, limit the loop to that client's folder. Stop on any error. Verification checks the personal skill files, not whether the desktop applications are installed or have granted folder permissions.
