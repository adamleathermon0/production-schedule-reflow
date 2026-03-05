# Production Schedule Reflow

**Adam Leathermon**

A production schedule reflow system for a manufacturing facility. When disruptions occur (delays, machine breakdowns, maintenance), the system reschedules work orders while respecting dependencies, work center capacity, shift boundaries, and maintenance windows.

## Quick start

```bash
npm install
npm run reflow
```

No build step: `reflow` runs TypeScript directly via `tsx`. To compile and run from `dist/` instead:

```bash
npm run build
npm start
```

## Algorithm overview

**DAG (Directed Acyclic Graph):** Dependencies form a directed graph (parent → child). We require it to be acyclic. The algorithm uses a topological sort (Kahn’s algorithm) so every parent is placed before its children; if a cycle exists, we throw “circular dependency detected”.

1. **Topological order**  
   Work orders are processed in dependency order: all parent orders are placed before any child. Circular dependencies cause an error.

2. **Placement per order**  
   For each work order (maintenance orders are left unchanged):
   - **Earliest start** = max of:
     - End time of all dependency parents
     - Next free slot on the work center (after the previous order on that center)
   - **End time** is computed with **shift-aware duration**: only minutes within shift hours and outside maintenance windows count. Work “pauses” outside shifts and resumes in the next shift. If `setupTimeMinutes` is set, total working time = setup + production duration.

3. **Validation**  
   After reflow, the schedule is checked for:
   - Dependencies: every child starts after all its parents end
   - Work center conflicts: no overlapping orders on the same center
   - Shifts: start is in working time and the span contains exactly (setup + duration) working minutes

All dates are in UTC. The implementation uses [Luxon](https://moment.github.io/luxon/) for date handling.

## Project structure

```
src/
├── reflow/
│   ├── reflow.service.ts   # Main reflow algorithm
│   ├── constraint-checker.ts # Validation (deps, conflicts, shifts, maintenance)
│   └── types.ts            # TypeScript types
├── utils/
│   └── date-utils.ts       # Shift/maintenance-aware date helpers (Luxon)
├── data/
│   ├── scenario-1-delay-cascade.ts
│   ├── scenario-2-shift-maintenance.ts
│   ├── scenario-3-multi-constraint.ts
│   ├── scenario-4-impossible-cycle.ts
│   ├── scenario-5-impossible-no-slot.ts
│   └── scenario-6-setup-time.ts
└── index.ts                # Run all scenarios and print results
```

## Sample scenarios

1. **Delay cascade**  
   One order (WO-001) is delayed; WO-002 and WO-003 depend on it and are rescheduled after it on the same work center.

2. **Shift + maintenance**  
   An order that originally had an end time outside shift hours is corrected so that only working minutes (within shifts, excluding maintenance) are counted; the end time is recalculated across a shift boundary and past a maintenance window.

3. **Multiple work centers + dependencies + maintenance**  
   Two lines (A and B); one order on A, one on B, and a third order on A that depends on both. Line A has a maintenance window; the reflow places the dependent order after both parents and after maintenance.

4. **Impossible: circular dependency**  
   WO-X → WO-Y → WO-Z → WO-X. Reflow throws with a clear error message.

5. **Impossible: no shifts**  
   Work center has an empty `shifts` array. Reflow throws when it cannot find any working time.

6. **Setup time**  
   Work order has `setupTimeMinutes: 30` and `durationMinutes: 90`; total working time = 120 min within shifts.

## Usage example

```typescript
import { ReflowService } from "./reflow/reflow.service";

const reflowService = new ReflowService();
const result = reflowService.reflow({
  workOrders: [...],
  workCenters: [...],
  manufacturingOrders: [...],
});

console.log(result.updatedWorkOrders); // New schedule
console.log(result.changes);            // What moved and why
console.log(result.explanation);       // Human-readable summary
console.log(result.totalDelayMinutes); // Sum of (new_end - original_end) for changed orders
console.log(result.numberOfOrdersAffected); // Count of orders that moved
```

## Trade-offs

- **Greedy “as early as possible” placement:** We do not optimize for due dates or minimal delay; we place each order at the earliest feasible start. A more advanced solver could minimize total delay or number of moves.
- **No backtracking:** If placing an order early causes a later conflict (e.g. with a fixed maintenance order), we do not backtrack; the current design assumes maintenance and dependencies are consistent.
- **Single pass:** Reflow runs in one topological pass. Alternative designs could iterate until fixed point or use constraint programming.

## Known limitations

- **Utilization metrics** are not computed (see `@upgrade` in code). Work center idle time is not reported.
- **Due dates** from manufacturing orders are not enforced; reflow only ensures feasibility.
- **Resource conflicts** beyond “one order per work center” (e.g. shared operators, tools) are not modeled.
- **Planning window:** The schedule floor is the earliest start in the input; we do not support a user-defined horizon.

## Future improvements (@upgrade in code)

- `setupTimeMinutes` is implemented; optional **separate setup vs production** reporting in changes.
- **Utilization:** `(total working minutes) / (available shift minutes)` per work center.
- **Work center idle time** between consecutive orders.
- **Due-date awareness:** Prefer schedules that meet manufacturing order due dates when multiple valid options exist.

## Requirements

- Node.js 18+
- TypeScript 5.x
- Luxon (see `package.json`)

## Tests

Optional test suite (Vitest):

```bash
npm test
```

Tests cover: shift-aware end date calculation, constraint validation (dependencies, work center), reflow delay cascade, and circular dependency detection.

## AI prompts

See `prompts/algorithm-design.md` for prompts used when designing the algorithm.

## License

MIT
