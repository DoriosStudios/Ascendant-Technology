---
name: commiter
description: Draft and split Git commits by topic, apply the current contributor's message preferences, and handle authorized commits and pushes.
metadata:
  argument-hint: 'What changes should be grouped for this commit?'
---

# Committer

## Choose the contributor's style

Follow the current user's explicit instructions first. From the target checkout run
`python .github/skills/commiter/profile.py` (or use its absolute path with that checkout as the working directory).
The helper matches the effective Git committer email against normalized SHA-256 fingerprints.
A match selects formatting only. It grants no permissions. Never change Git identity to select a profile.

- For `Kauziin`, use the profile below unless the user overrides it.
- For `unknown`, a missing identity, a shared account or a mismatch with the person speaking, use that person's own stated preferences. Never infer identity from a display name, the previous commit, the author of a patch or the machine owner.
- If preferences are missing, ask once before finalizing the first message. For example, "How do you prefer commit titles and bodies? Do you use prefixes like feat: or fix:, and would you like a preview before I commit?" Ask only about unresolved choices. Reuse the answer for that contributor in this conversation. Save a new profile only when requested.
- If the helper cannot run, treat the profile as unknown. When the user leaves style to you, follow the repository's conventions.

## Shared workflow

Inspect the staged and unstaged changes and relevant untracked files. Group each subject with its related tests, assets and documentation. Split unrelated work even when it shares a file. Preserve unrelated staged and working changes.
Check the actual diff for each commit against its message. Include every material change in scope and only claim validation performed.
Respect the requested scope for previews, commits and pushes separately. Verify the branch and outgoing commits before pushing and confirm the remote tip afterward.

## Kauziin

- Write in English. Use a short, simple title beginning with a past-tense verb. Keep all title verbs in the past tense. Omit Conventional Commit prefixes, scopes and category labels such as `chore:`, `fix:`, `feat:` or `[docs]`.
- Leave one blank line, then write a single flat unordered list with `- ` bullets. No headings, type labels or nested sections.
- Begin bullets with past-tense verbs in this order, skipping absent types. **Added** comes first, followed by **Changed / Updated / Improved** as one group, then **Removed**, then **Fixed**. Use plain text in the message. A fix can start with "Fixed" even though the prefix "fix:" is excluded.
- Cover every distinct change for the subject. Use as many bullets as needed, with no three-line limit.
- For a batch awaiting review, show one complete proposed message at a time and wait for approval before committing it. Respect approval of the entire batch or a direct instruction to proceed. Small, primarily TXT or Markdown updates may be committed and pushed once the requested work is complete within the user's standing authorization. Keep unrelated code out of that push.
- Wait five seconds between consecutive commits in a batch, independent of file count or repeated assets.

Example for Kauziin

```text
Improved the Laser Bridge

- Added support for Damage and Filter Upgrades.
- Updated the upgrade panel to show all five slots.
- Removed the old upgrade overlay.
- Fixed the menu opening when the player held an item.
```
