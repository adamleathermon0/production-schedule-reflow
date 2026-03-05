# AI Prompts Used – Algorithm Design

## Shift-aware end date

- **Prompt (concept):** "Given a work order start time and duration in working minutes, compute the end time. Work only happens during shift hours; outside shifts time pauses and resumes in the next shift. Use Luxon for dates, UTC."
- **Used for:** Implementing `calculateEndDateWithShifts` in `date-utils.ts` and ensuring the reflow service uses it when placing orders.

## Dependency ordering

- **Prompt (concept):** "Schedule work orders respecting dependencies: all parents must finish before a child starts. Multiple parents are allowed. Return orders in a valid execution order (topological order). Detect cycles."
- **Used for:** Topological sort in `reflow.service.ts` so we place parent orders before children and throw on circular dependencies.

## Constraint check order

- **Prompt (concept):** "Validate a production schedule: (1) dependencies – child start >= all parent ends; (2) work center – no overlapping orders on same center; (3) shifts – work only in shift hours; (4) maintenance – no work in maintenance windows. In what order should we check?"
- **Used for:** Implementing `constraint-checker.ts` and running validation after reflow to ensure the output schedule is valid.
