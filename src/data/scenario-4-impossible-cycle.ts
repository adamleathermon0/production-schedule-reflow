/**
 * Scenario 4: Impossible schedule – circular dependency
 *
 * WO-X depends on WO-Z, WO-Z depends on WO-Y, WO-Y depends on WO-X.
 * Reflow throws: "circular dependency detected among work orders".
 */
import type { WorkOrder, WorkCenter, ManufacturingOrder } from "../reflow/types";

const mon8 = "2025-03-03T08:00:00.000Z";
const mon10 = "2025-03-03T10:00:00.000Z";
const mon12 = "2025-03-03T12:00:00.000Z";

export const workCentersImpossible: WorkCenter[] = [
  {
    docId: "wc-1",
    docType: "workCenter",
    data: {
      name: "Line 1",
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

export const workOrdersImpossibleCycle: WorkOrder[] = [
  {
    docId: "wo-x",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-X",
      manufacturingOrderId: "mo-x",
      workCenterId: "wc-1",
      startDate: mon8,
      endDate: mon10,
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: ["wo-z"],
    },
  },
  {
    docId: "wo-y",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-Y",
      manufacturingOrderId: "mo-y",
      workCenterId: "wc-1",
      startDate: mon10,
      endDate: mon12,
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: ["wo-x"],
    },
  },
  {
    docId: "wo-z",
    docType: "workOrder",
    data: {
      workOrderNumber: "WO-Z",
      manufacturingOrderId: "mo-z",
      workCenterId: "wc-1",
      startDate: mon12,
      endDate: "2025-03-03T14:00:00.000Z",
      durationMinutes: 120,
      isMaintenance: false,
      dependsOnWorkOrderIds: ["wo-y"],
    },
  },
];

export const manufacturingOrdersImpossible: ManufacturingOrder[] = [];
