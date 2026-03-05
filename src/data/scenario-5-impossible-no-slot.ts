/**
 * Scenario 5: Impossible schedule – work center has no shifts
 *
 * Work center has an empty shifts array (misconfiguration). Reflow throws when
 * computing next work start: "could not find work start (possible no shifts?)".
 */
import type { WorkOrder, WorkCenter, ManufacturingOrder } from "../reflow/types";

export const workCentersNoSlot: WorkCenter[] = [
  {
    docId: "wc-blocked",
    docType: "workCenter",
    data: {
      name: "Line No Shifts",
      shifts: [], // No operating hours – impossible to schedule
      maintenanceWindows: [],
    },
  },
];

export const workOrdersNoSlot: WorkOrder[] = [
  {
    docId: "wo-need-slot",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-NEED-SLOT",
      manufacturingOrderId: "mo-1",
      workCenterId: "wc-blocked",
      startDate: "2025-03-03T08:00:00.000Z",
      endDate: "2025-03-03T10:00:00.000Z",
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: [],
    },
  },
];

export const manufacturingOrdersNoSlot: ManufacturingOrder[] = [];
