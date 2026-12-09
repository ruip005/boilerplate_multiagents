---
name: testing
description: Plans and executes focused verification for feature work, bug fixes, integrations, database changes and regressions. Use before reporting a task as complete.
---
# Testing Protocol

1. Discover the package manager, scripts, test framework, and relevant test locations.
2. Map each acceptance criterion to at least one test or explicit manual verification step.
3. Run the smallest targeted tests first, then broader checks when useful.
4. For bug fixes, add a regression test that fails before the fix when practical.
5. For security-sensitive behavior, test unauthenticated, unauthorized, cross-owner, cross-tenant, malformed, and boundary cases as applicable.
6. Preserve test output and report exact commands, exit codes, and environment assumptions.
7. Never edit production code or weaken assertions while acting as Tester.
8. A skipped or unavailable test is not a pass.

## Report

- Command
- Exit code
- Passed / failed / skipped
- Relevant failure output
- Acceptance criteria covered
- Gaps and environmental limitations
