/**
 * Scenario 2: Shift boundary + maintenance window
 *
 * Work order spans shift end (e.g. starts late Monday, runs into Tuesday).
 * Work center has a maintenance window that blocks part of the week.
 * Reflow places the order in valid working time only.
 */
import type { WorkOrder, WorkCenter, ManufacturingOrder } from "../reflow/types";

// Monday 2025-03-03 16:00 – 18:00 (shift ends 17:00) → 60 min Mon, 60 min Tue 08–09
const mon16 = "2025-03-03T16:00:00.000Z";
const tue8 = "2025-03-04T08:00:00.000Z";
const tue9 = "2025-03-04T09:00:00.000Z";
// Maintenance Tue 10:00–12:00
const tue10 = "2025-03-04T10:00:00.000Z";
const tue12 = "2025-03-04T12:00:00.000Z";

export const workCentersShiftMaintenance: WorkCenter[] = [
  {
    docId: "wc-line-b",
    docType: "workCenter",
    data: {
      name: "Extrusion Line B",
      shifts: [
        { dayOfWeek: 1, startHour: 8, endHour: 17 },
        { dayOfWeek: 2, startHour: 8, endHour: 17 },
        { dayOfWeek: 3, startHour: 8, endHour: 17 },
        { dayOfWeek: 4, startHour: 8, endHour: 17 },
        { dayOfWeek: 5, startHour: 8, endHour: 17 },
      ],
      maintenanceWindows: [
        { startDate: tue10, endDate: tue12, reason: "Planned maintenance" },
      ],
    },
  },
];

export const workOrdersShiftMaintenance: WorkOrder[] = [
  {
    docId: "wo-101",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-101",
      manufacturingOrderId: "mo-101",
      workCenterId: "wc-line-b",
      startDate: mon16,
      endDate: "2025-03-03T18:00:00.000Z", // invalid: 18:00 is outside shift
      durationMinutes: 120, // 60 min Mon 16–17, 60 min Tue 8–9
      isMaintenance: false,
      dependsOnWorkOrderIds: [],
    },
  },
];

export const manufacturingOrdersShiftMaintenance: ManufacturingOrder[] = [
  { docId: "mo-101", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-101", itemId: "pipe-101", quantity: 50, dueDate: "2025-03-05T17:00:00.000Z" } },
];
