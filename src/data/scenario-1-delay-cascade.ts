/**
 * Scenario 1: Delay Cascade
 *
 * One order (WO-001) is delayed. Downstream orders (WO-002, WO-003) depend on it
 * and must be pushed back. Same work center: Line A. Mon–Fri 8–17.
 */
import type { WorkOrder, WorkCenter, ManufacturingOrder } from "../reflow/types";

// Mon 2025-03-03 08:00 – 10:00 (120 min)
const mon8 = "2025-03-03T08:00:00.000Z";
const mon10 = "2025-03-03T10:00:00.000Z";
// Delayed: WO-001 now ends at 12:00 instead of 10:00
const mon12 = "2025-03-03T12:00:00.000Z";
const mon14 = "2025-03-03T14:00:00.000Z";
const mon17 = "2025-03-03T17:00:00.000Z";

export const workCentersDelayCascade: WorkCenter[] = [
  {
    docId: "wc-line-a",
    docType: "workCenter",
    data: {
      name: "Extrusion Line A",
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

export const workOrdersDelayCascade: WorkOrder[] = [
  {
    docId: "wo-001",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-001",
      manufacturingOrderId: "mo-1",
      workCenterId: "wc-line-a",
      startDate: mon8,
      endDate: mon12, // delayed: took 240 min instead of 120
      durationMinutes: 240, // disrupted state: ran longer
      isMaintenance: false,
      dependsOnWorkOrderIds: [],
    },
  },
  {
    docId: "wo-002",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-002",
      manufacturingOrderId: "mo-2",
      workCenterId: "wc-line-a",
      startDate: mon10, // was planned right after WO-001 at 10; now invalid (overlap)
      endDate: mon14,
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: ["wo-001"],
    },
  },
  {
    docId: "wo-003",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-003",
      manufacturingOrderId: "mo-3",
      workCenterId: "wc-line-a",
      startDate: mon14,
      endDate: mon17,
      durationMinutes: 180,
      isMaintenance: false,
      dependsOnWorkOrderIds: ["wo-002"],
    },
  },
];

export const manufacturingOrdersDelayCascade: ManufacturingOrder[] = [
  { docId: "mo-1", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-001", itemId: "pipe-1", quantity: 100, dueDate: "2025-03-05T17:00:00.000Z" } },
  { docId: "mo-2", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-002", itemId: "pipe-2", quantity: 200, dueDate: "2025-03-06T17:00:00.000Z" } },
  { docId: "mo-3", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-003", itemId: "pipe-3", quantity: 150, dueDate: "2025-03-07T17:00:00.000Z" } },
];
