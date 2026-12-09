---
name: task-planning
description: Breaks an engineering request into scoped tasks with acceptance criteria, risk classification, dependencies, parallelism and model-tier recommendations. Use when triaging new work or creating GitHub issues.
---
# Task Planning

1. Restate the outcome, not the implementation guess.
2. Inspect the repository and identify constraints before decomposing work.
3. Classify complexity (low/medium/high), risk (standard/elevated/critical), uncertainty, and scope.
4. Split only when subtasks can have independent acceptance criteria and non-overlapping write ownership.
5. Define explicit dependencies and a serial integration point.
6. Recommend the smallest capable model tier: Hydrogen for bounded/simple tasks, Neon for ordinary multi-file feature work, Carbon for complex architecture or high-risk work.
7. Force Carbon plus an independent reviewer for security, auth, tenancy, cryptography, data integrity, production infrastructure, or irreversible operations.
8. Write testable acceptance criteria. Avoid vague criteria such as "works correctly".
9. Identify required human decisions and do not silently assume them.

## Output

- Goal and scope
- Complexity / risk / uncertainty
- Suggested model tier and rationale
- Task breakdown with file ownership
- Dependencies and integration order
- Acceptance criteria
- Verification plan
- Open questions / approval gates
