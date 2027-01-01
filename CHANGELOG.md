# Changelog

## 0.6.2

- Handle Windows Git path aliases and case-only artifact renames. Include PowerShell and POSIX examples for status, save and continue in every installed skill.
- Record completed file renames with `renamedArtifacts` and keep unrelated tracking metadata. Combine renames with intentional removals in one save.
- Reject missing destinations, live sources, duplicate mappings and unsafe paths before publishing a revision.
- Add a 15-second illustrated walkthrough and move advanced usage into the [full guide](docs/guide.md).

## 0.6.1

- Let clients request native permission once for a blocked save when the helper confirms no revision was published.
- Record intentional removals without rebuilding the full artifact list.

[Pin 0.6.1 by commit](https://github.com/durgeshunde/PromptCarry/tree/aa328d7b82cf65ff76e84d86c445e9cb6adce847)
