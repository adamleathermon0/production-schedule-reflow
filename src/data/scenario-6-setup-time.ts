/**
 * Scenario 6: Setup time
 *
 * Work order has setupTimeMinutes (e.g. 30) before production (durationMinutes 90).
 * Total working time = 30 + 90 = 120 min within shifts.
 */
import type { WorkOrder, WorkCenter, ManufacturingOrder } from "../reflow/types";

const mon8 = "2025-03-03T08:00:00.000Z";
const mon10 = "2025-03-03T10:00:00.000Z";

export const workCentersSetup: WorkCenter[] = [
  {
    docId: "wc-line-c",
    docType: "workCenter",
    data: {
      name: "Extrusion Line C",
      shifts: [
        { dayOfWeek: 1, startHour: 8, endHour: 17 },
        { dayOfWeek: 2, startHour: 8, endHour: 17 },
        { dayOfWeek: 3, startHour: 8, endHour: 17 },
        { dayOfWeek: 4, startHour: 8, endHour: 17 },
        { dayOfWeek: 5, startHour: 8, endHour: 17 },
      ],
      maintenanceWindows: [],
    },
  },
];

export const workOrdersSetup: WorkOrder[] = [
  {
    docId: "wo-setup",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-SETUP",
      manufacturingOrderId: "mo-setup",
      workCenterId: "wc-line-c",
      startDate: mon8,
      endDate: mon10,
      durationMinutes: 90,
      setupTimeMinutes: 30, // 30 min setup + 90 min production = 120 min total
      isMaintenance: false,
      dependsOnWorkOrderIds: [],
    },
  },
];

export const manufacturingOrdersSetup: ManufacturingOrder[] = [
  {
    docId: "mo-setup",
    docType: "manufacturingOrder",
    data: {
      manufacturingOrderNumber: "MO-SETUP",
      itemId: "pipe-setup",
      quantity: 80,
      dueDate: "2025-03-05T17:00:00.000Z",
    },
  },
];
