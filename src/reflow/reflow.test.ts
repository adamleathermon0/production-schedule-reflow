/**
 * Tests for production schedule reflow.
 */
import { describe, it, expect } from "vitest";
import { ReflowService } from "./reflow.service";
import { validateSchedule } from "./constraint-checker";
import type { WorkOrder, WorkCenter } from "./types";
import {
  parseUTC,
  calculateEndDateWithShifts,
  isWorkingTime,
  nextWorkStart,
} from "../utils/date-utils";

const mon8 = "2025-03-03T08:00:00.000Z";
const mon10 = "2025-03-03T10:00:00.000Z";
const mon12 = "2025-03-03T12:00:00.000Z";

const shiftsMonFri = [
  { dayOfWeek: 1, startHour: 8, endHour: 17 },
  { dayOfWeek: 2, startHour: 8, endHour: 17 },
  { dayOfWeek: 3, startHour: 8, endHour: 17 },
  { dayOfWeek: 4, startHour: 8, endHour: 17 },
  { dayOfWeek: 5, startHour: 8, endHour: 17 },
];

describe("date-utils", () => {
  it("calculateEndDateWithShifts: 120 min starting Mon 8AM ends Mon 10AM", () => {
    const start = parseUTC(mon8);
    const end = calculateEndDateWithShifts(start, 120, shiftsMonFri, []);
    expect(end.toISO()).toBe("2025-03-03T10:00:00.000Z");
  });

  it("calculateEndDateWithShifts: 120 min starting Mon 4PM spans to Tue 9AM", () => {
    const start = parseUTC("2025-03-03T16:00:00.000Z"); // Mon 4PM, shift ends 5PM
    const end = calculateEndDateWithShifts(start, 120, shiftsMonFri, []);
    expect(end.toISO()).toBe("2025-03-04T09:00:00.000Z"); // 60 min Mon 4-5PM, 60 min Tue 8-9AM
  });

  it("nextWorkStart at Mon 8AM returns same minute", () => {
    const t = parseUTC(mon8);
    const next = nextWorkStart(t, shiftsMonFri, []);
    expect(next.toISO()).toBe(mon8);
  });

  it("isWorkingTime: Mon 8AM is working, Mon 2AM is not", () => {
    expect(isWorkingTime(parseUTC(mon8), shiftsMonFri, [])).toBe(true);
    expect(isWorkingTime(parseUTC("2025-03-03T02:00:00.000Z"), shiftsMonFri, [])).toBe(false);
  });
});

describe("constraint-checker", () => {
  it("valid schedule has no violations", () => {
    const orders: WorkOrder[] = [
      {
        docId: "wo-1",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-1",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon10,
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      },
    ];
    const centers: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: shiftsMonFri, maintenanceWindows: [] },
      },
    ];
    const r = validateSchedule(orders, centers);
    expect(r.valid).toBe(true);
    expect(r.violations).toHaveLength(0);
  });

  it("dependency violation when child starts before parent ends", () => {
    const orders: WorkOrder[] = [
      {
        docId: "wo-1",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-1",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon12,
          durationMinutes: 240,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      },
      {
        docId: "wo-2",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-2",
          manufacturingOrderId: "mo-2",
          workCenterId: "wc-1",
          startDate: mon10, // before WO-1 ends at 12
          endDate: mon12,
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-1"],
        },
      },
    ];
    const centers: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: shiftsMonFri, maintenanceWindows: [] },
      },
    ];
    const r = validateSchedule(orders, centers);
    expect(r.valid).toBe(false);
    expect(r.violations.some((v) => v.type === "dependency")).toBe(true);
  });
});

describe("ReflowService", () => {
  it("delay cascade: downstream orders move after delayed parent", () => {
    const reflow = new ReflowService();
    const workOrders: WorkOrder[] = [
      {
        docId: "wo-001",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-001",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon12,
          durationMinutes: 240,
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
          workCenterId: "wc-1",
          startDate: mon10,
          endDate: "2025-03-03T14:00:00.000Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-001"],
        },
      },
    ];
    const workCenters: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: shiftsMonFri, maintenanceWindows: [] },
      },
    ];
    const result = reflow.reflow({
      workOrders,
      workCenters,
      manufacturingOrders: [],
    });
    expect(result.valid).toBe(true);
    const wo001 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-001")!;
    const wo002 = result.updatedWorkOrders.find((o) => o.data.workOrderNumber === "WO-002")!;
    expect(wo001.data.endDate).toBe(mon12);
    expect(wo002.data.startDate).toBe(mon12);
    expect(result.changes.some((c) => c.workOrderNumber === "WO-002")).toBe(true);
  });

  it("throws on circular dependency", () => {
    const reflow = new ReflowService();
    const workOrders: WorkOrder[] = [
      {
        docId: "wo-a",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-A",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon10,
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-c"],
        },
      },
      {
        docId: "wo-b",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-B",
          manufacturingOrderId: "mo-2",
          workCenterId: "wc-1",
          startDate: mon10,
          endDate: mon12,
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-a"],
        },
      },
      {
        docId: "wo-c",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-C",
          manufacturingOrderId: "mo-3",
          workCenterId: "wc-1",
          startDate: mon12,
          endDate: "2025-03-03T14:00:00.000Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-b"],
        },
      },
    ];
    const workCenters: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: shiftsMonFri, maintenanceWindows: [] },
      },
    ];
    expect(() =>
      reflow.reflow({ workOrders, workCenters, manufacturingOrders: [] })
    ).toThrow(/circular dependency/);
  });

  it("setup time: 30 min setup + 90 min production = 120 min total, ends at 10:00", () => {
    const reflow = new ReflowService();
    const workOrders: WorkOrder[] = [
      {
        docId: "wo-setup",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-SETUP",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon10,
          durationMinutes: 90,
          setupTimeMinutes: 30,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      },
    ];
    const workCenters: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: shiftsMonFri, maintenanceWindows: [] },
      },
    ];
    const result = reflow.reflow({
      workOrders,
      workCenters,
      manufacturingOrders: [],
    });
    expect(result.valid).toBe(true);
    const wo = result.updatedWorkOrders[0];
    expect(wo.data.startDate).toBe(mon8);
    expect(wo.data.endDate).toBe(mon10);
  });

  it("throws when work center has no shifts", () => {
    const reflow = new ReflowService();
    const workOrders: WorkOrder[] = [
      {
        docId: "wo-1",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-1",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon10,
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: [],
        },
      },
    ];
    const workCenters: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: [], maintenanceWindows: [] },
      },
    ];
    expect(() =>
      reflow.reflow({ workOrders, workCenters, manufacturingOrders: [] })
    ).toThrow(/no shifts|could not find work start/i);
  });

  it("returns optimization metrics: totalDelayMinutes and numberOfOrdersAffected", () => {
    const reflow = new ReflowService();
    const workOrders: WorkOrder[] = [
      {
        docId: "wo-001",
        docType: "workOrder",
        data: {
          workOrderNumber: "WO-001",
          manufacturingOrderId: "mo-1",
          workCenterId: "wc-1",
          startDate: mon8,
          endDate: mon12,
          durationMinutes: 240,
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
          workCenterId: "wc-1",
          startDate: mon10,
          endDate: "2025-03-03T14:00:00.000Z",
          durationMinutes: 120,
          isMaintenance: false,
          dependsOnWorkOrderIds: ["wo-001"],
        },
      },
    ];
    const workCenters: WorkCenter[] = [
      {
        docId: "wc-1",
        docType: "workCenter",
        data: { name: "Line 1", shifts: shiftsMonFri, maintenanceWindows: [] },
      },
    ];
    const result = reflow.reflow({
      workOrders,
      workCenters,
      manufacturingOrders: [],
    });
    expect(result.numberOfOrdersAffected).toBe(1);
    expect(result.totalDelayMinutes).toBe(0); // WO-002 end stays 14:00
  });
});
