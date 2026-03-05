/**
 * Validates that a schedule satisfies all hard constraints:
 * - Dependencies: all parents complete before child starts
 * - Work center: no overlapping orders on same work center
 * - Shifts: work only during shift hours
 * - Maintenance: no work during maintenance windows
 */
import { DateTime } from "luxon";
import type { WorkOrder, WorkCenter } from "./types";
import {
  parseUTC,
  isWorkingTime,
  workingMinutesInInterval,
} from "../utils/date-utils";

export interface ConstraintViolation {
  type: "dependency" | "work_center_conflict" | "shift" | "maintenance";
  message: string;
  workOrderNumber?: string;
  workOrderId?: string;
}

/**
 * Get work center by id from list.
 */
function getWorkCenter(
  workCenterId: string,
  workCenters: WorkCenter[]
): WorkCenter | undefined {
  return workCenters.find((wc) => wc.docId === workCenterId);
}

/**
 * Check that all dependency parents finish before this order starts.
 */
export function checkDependencies(
  order: WorkOrder,
  ordersById: Map<string, WorkOrder>
): ConstraintViolation[] {
  const violations: ConstraintViolation[] = [];
  const start = parseUTC(order.data.startDate);
  for (const parentId of order.data.dependsOnWorkOrderIds) {
    const parent = ordersById.get(parentId);
    if (!parent) {
      violations.push({
        type: "dependency",
        message: `Parent work order ${parentId} not found`,
        workOrderNumber: order.data.workOrderNumber,
        workOrderId: order.docId,
      });
      continue;
    }
    const parentEnd = parseUTC(parent.data.endDate);
    if (parentEnd > start) {
      violations.push({
        type: "dependency",
        message: `Order ${order.data.workOrderNumber} starts at ${order.data.startDate} but parent ${parent.data.workOrderNumber} ends at ${parent.data.endDate}`,
        workOrderNumber: order.data.workOrderNumber,
        workOrderId: order.docId,
      });
    }
  }
  return violations;
}

/**
 * Check for overlapping orders on the same work center.
 */
export function checkWorkCenterConflicts(
  orders: WorkOrder[]
): ConstraintViolation[] {
  const violations: ConstraintViolation[] = [];
  const byCenter = new Map<string, WorkOrder[]>();
  for (const o of orders) {
    const list = byCenter.get(o.data.workCenterId) ?? [];
    list.push(o);
    byCenter.set(o.data.workCenterId, list);
  }
  for (const [, list] of byCenter) {
    const sorted = [...list].sort(
      (a, b) =>
        parseUTC(a.data.startDate).toMillis() -
        parseUTC(b.data.startDate).toMillis()
    );
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const curr = sorted[i];
      const prevEnd = parseUTC(prev.data.endDate).toMillis();
      const currStart = parseUTC(curr.data.startDate).toMillis();
      if (currStart < prevEnd) {
        violations.push({
          type: "work_center_conflict",
          message: `${curr.data.workOrderNumber} starts at ${curr.data.startDate} before ${prev.data.workOrderNumber} ends at ${prev.data.endDate}`,
          workOrderNumber: curr.data.workOrderNumber,
          workOrderId: curr.docId,
        });
      }
    }
  }
  return violations;
}

/**
 * Check that the order's start is in working time and that the span start->end
 * contains exactly (setupTimeMinutes + durationMinutes) of working time.
 */
export function checkShiftAndMaintenance(
  order: WorkOrder,
  workCenters: WorkCenter[]
): ConstraintViolation[] {
  const violations: ConstraintViolation[] = [];
  const wc = getWorkCenter(order.data.workCenterId, workCenters);
  if (!wc) return violations;

  const start = parseUTC(order.data.startDate);
  const end = parseUTC(order.data.endDate);
  if (!isWorkingTime(start, wc.data.shifts, wc.data.maintenanceWindows)) {
    violations.push({
      type: "shift",
      message: `Order ${order.data.workOrderNumber} start ${order.data.startDate} is outside shift or in maintenance`,
      workOrderNumber: order.data.workOrderNumber,
      workOrderId: order.docId,
    });
  }
  const expectedWorkingMins =
    (order.data.setupTimeMinutes ?? 0) + order.data.durationMinutes;
  const workingMins = workingMinutesInInterval(
    start,
    end,
    wc.data.shifts,
    wc.data.maintenanceWindows
  );
  if (workingMins !== expectedWorkingMins) {
    violations.push({
      type: "shift",
      message: `Order ${order.data.workOrderNumber} has ${expectedWorkingMins} working minutes (setup+duration) but span contains ${workingMins}`,
      workOrderNumber: order.data.workOrderNumber,
      workOrderId: order.docId,
    });
  }
  return violations;
}

/**
 * Run all constraint checks on a set of work orders.
 */
export function validateSchedule(
  workOrders: WorkOrder[],
  workCenters: WorkCenter[]
): { valid: boolean; violations: ConstraintViolation[] } {
  const violations: ConstraintViolation[] = [];
  const byId = new Map(workOrders.map((o) => [o.docId, o]));

  for (const order of workOrders) {
    violations.push(...checkDependencies(order, byId));
    violations.push(
      ...checkShiftAndMaintenance(order, workCenters)
    );
  }
  violations.push(...checkWorkCenterConflicts(workOrders));

  return {
    valid: violations.length === 0,
    violations,
  };
}
