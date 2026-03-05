/**
 * Entry point: run reflow on all sample scenarios and print results.
 */
import { ReflowService } from "./reflow/reflow.service";
import {
  workOrdersDelayCascade,
  workCentersDelayCascade,
  manufacturingOrdersDelayCascade,
} from "./data/scenario-1-delay-cascade";
import {
  workOrdersShiftMaintenance,
  workCentersShiftMaintenance,
  manufacturingOrdersShiftMaintenance,
} from "./data/scenario-2-shift-maintenance";
import {
  workOrdersMulti,
  workCentersMulti,
  manufacturingOrdersMulti,
} from "./data/scenario-3-multi-constraint";
import {
  workOrdersImpossibleCycle,
  workCentersImpossible,
  manufacturingOrdersImpossible,
} from "./data/scenario-4-impossible-cycle";
import {
  workOrdersNoSlot,
  workCentersNoSlot,
  manufacturingOrdersNoSlot,
} from "./data/scenario-5-impossible-no-slot";
import {
  workOrdersSetup,
  workCentersSetup,
  manufacturingOrdersSetup,
} from "./data/scenario-6-setup-time";

function runScenario(
  name: string,
  workOrders: import("./reflow/types").WorkOrder[],
  workCenters: import("./reflow/types").WorkCenter[],
  manufacturingOrders: import("./reflow/types").ManufacturingOrder[]
) {
  console.log("\n" + "=".repeat(60));
  console.log(`Scenario: ${name}`);
  console.log("=".repeat(60));

  const reflow = new ReflowService();
  const result = reflow.reflow({
    workOrders,
    workCenters,
    manufacturingOrders,
  });

  console.log("\n--- Changes ---");
  if (result.changes.length === 0) {
    console.log("(No schedule changes)");
  } else {
    for (const c of result.changes) {
      console.log(
        `${c.workOrderNumber}: ${c.previousStart} → ${c.newStart} (end: ${c.previousEnd} → ${c.newEnd})`
      );
      console.log(`  Reason: ${c.reason}`);
    }
  }

  console.log("\n--- Explanation ---");
  for (const line of result.explanation) {
    console.log(" ", line);
  }

  console.log("\n--- Updated schedule ---");
  for (const o of result.updatedWorkOrders) {
    const setup = o.data.setupTimeMinutes != null ? ` setup=${o.data.setupTimeMinutes}m` : "";
    console.log(
      `  ${o.data.workOrderNumber} (${o.data.workCenterId}): ${o.data.startDate} – ${o.data.endDate} (${o.data.durationMinutes} min${setup})`
    );
  }

  console.log("\nValid:", result.valid);
  if (result.totalDelayMinutes != null || result.numberOfOrdersAffected != null) {
    console.log(
      "Metrics: totalDelayMinutes =",
      result.totalDelayMinutes ?? 0,
      ", numberOfOrdersAffected =",
      result.numberOfOrdersAffected ?? 0
    );
  }
}

function runImpossibleScenario(
  name: string,
  workOrders: import("./reflow/types").WorkOrder[],
  workCenters: import("./reflow/types").WorkCenter[],
  manufacturingOrders: import("./reflow/types").ManufacturingOrder[]
) {
  console.log("\n" + "=".repeat(60));
  console.log(`Scenario: ${name}`);
  console.log("=".repeat(60));
  const reflow = new ReflowService();
  try {
    reflow.reflow({ workOrders, workCenters, manufacturingOrders });
    console.log("Unexpected: reflow did not throw.");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.log("\n--- Impossible schedule (expected error) ---");
    console.log("Error:", msg);
    console.log("\nExplanation: constraints cannot be satisfied.");
  }
}

function main() {
  console.log("Production Schedule Reflow – Demo");
  runScenario(
    "1. Delay cascade (one order delayed → downstream pushed)",
    workOrdersDelayCascade,
    workCentersDelayCascade,
    manufacturingOrdersDelayCascade
  );
  runScenario(
    "2. Shift + maintenance (order span corrected)",
    workOrdersShiftMaintenance,
    workCentersShiftMaintenance,
    manufacturingOrdersShiftMaintenance
  );
  runScenario(
    "3. Multiple work centers + dependencies + maintenance",
    workOrdersMulti,
    workCentersMulti,
    manufacturingOrdersMulti
  );
  runImpossibleScenario(
    "4. Impossible: circular dependency (WO-X → WO-Y → WO-Z → WO-X)",
    workOrdersImpossibleCycle,
    workCentersImpossible,
    manufacturingOrdersImpossible
  );
  runImpossibleScenario(
    "5. Impossible: work center has no shifts",
    workOrdersNoSlot,
    workCentersNoSlot,
    manufacturingOrdersNoSlot
  );
  runScenario(
    "6. Setup time (30 min setup + 90 min production = 120 min total)",
    workOrdersSetup,
    workCentersSetup,
    manufacturingOrdersSetup
  );
  console.log("\nDone.");
}

main();
