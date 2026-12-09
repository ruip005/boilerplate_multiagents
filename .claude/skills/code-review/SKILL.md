---
name: code-review
description: Performs independent read-only review of code changes for correctness, regressions, maintainability, performance, and test coverage. Use before merging or completing implementation tasks.
---
# Code Review

Review the diff, not just the author's summary. Stay read-only.

## Checklist

- Does the change meet each acceptance criterion?
- Are edge cases, invalid input, errors, retries, and concurrency handled?
- Does it preserve existing behavior and public contracts?
- Are authorization and ownership checked at the correct boundary?
- Are data writes transactional and idempotent where required?
- Are logs useful without exposing secrets or personal data?
- Are tests meaningful and do they fail when the behavior is broken?
- Are dependencies, config, migrations, docs, and deployment assumptions updated?

## Findings format

For each finding: severity, file:line, evidence, impact, and concrete remediation. Avoid speculative findings; label uncertainty. End with `MADE_REVIEW: APPROVED` only when there are no blocking or high-severity issues and the available evidence is adequate. Otherwise end with `MADE_REVIEW: CHANGES_REQUIRED`.
