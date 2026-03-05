/**
 * Scenario 3: Multiple work centers + dependencies + maintenance
 *
 * Line A and Line B. WO-A1 and WO-B1 run in parallel; WO-A2 depends on both.
 * Maintenance on Line A forces WO-A1 to finish earlier and WO-A2 to start after
 * maintenance and after WO-B1.
 */
import type { WorkOrder, WorkCenter, ManufacturingOrder } from "../reflow/types";

const mon8 = "2025-03-03T08:00:00.000Z";
const mon10 = "2025-03-03T10:00:00.000Z";
const mon12 = "2025-03-03T12:00:00.000Z";
const mon14 = "2025-03-03T14:00:00.000Z";

export const workCentersMulti: WorkCenter[] = [
  {
    docId: "wc-a",
    docType: "workCenter",
    data: {
      name: "Line A",
      shifts: [
        { dayOfWeek: 1, startHour: 8, endHour: 17 },
        { dayOfWeek: 2, startHour: 8, endHour: 17 },
        { dayOfWeek: 3, startHour: 8, endHour: 17 },
        { dayOfWeek: 4, startHour: 8, endHour: 17 },
        { dayOfWeek: 5, startHour: 8, endHour: 17 },
      ],
      maintenanceWindows: [
        { startDate: mon10, endDate: mon12, reason: "Line A maintenance" },
      ],
    },
  },
  {
    docId: "wc-b",
    docType: "workCenter",
    data: {
      name: "Line B",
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

export const workOrdersMulti: WorkOrder[] = [
  {
    docId: "wo-a1",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-A1",
      manufacturingOrderId: "mo-a1",
      workCenterId: "wc-a",
      startDate: mon8,
      endDate: mon10, // 120 min: 8–10, then maintenance 10–12
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: [],
    },
  },
  {
    docId: "wo-b1",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-B1",
      manufacturingOrderId: "mo-b1",
      workCenterId: "wc-b",
      startDate: mon8,
      endDate: mon12, // 240 min
      durationMinutes: 240,
      isMaintenance: false,
      dependsOnWorkOrderIds: [],
    },
  },
  {
    docId: "wo-a2",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-A2",
      manufacturingOrderId: "mo-a2",
      workCenterId: "wc-a",
      startDate: mon12, // after WO-A1 and WO-B1 and after maintenance
      endDate: mon14,
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: ["wo-a1", "wo-b1"],
    },
  },
];

export const manufacturingOrdersMulti: ManufacturingOrder[] = [
  { docId: "mo-a1", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-A1", itemId: "item-a1", quantity: 100, dueDate: "2025-03-05T17:00:00.000Z" } },
  { docId: "mo-b1", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-B1", itemId: "item-b1", quantity: 200, dueDate: "2025-03-05T17:00:00.000Z" } },
  { docId: "mo-a2", docType: "manufacturingOrder", data: { manufacturingOrderNumber: "MO-A2", itemId: "item-a2", quantity: 150, dueDate: "2025-03-06T17:00:00.000Z" } },
];
