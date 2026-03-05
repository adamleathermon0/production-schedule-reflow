/**
 * Production schedule reflow service.
 *
 * Reflows work orders when disruptions occur: updates start/end dates so that
 * the schedule is valid (dependencies, no work center overlaps, shifts, maintenance).
 *
 * DAG (Directed Acyclic Graph) implementation:
 * - Dependencies form a directed graph (parent → child). We require it to be acyclic.
 * - topologicalOrder() performs a topological sort (Kahn's algorithm) so that every
 *   parent is placed before its children. If a cycle exists, not all nodes can have
 *   in-degree 0, so we throw "circular dependency detected".
 *
 * Order of operations:
 * 1. Topological order by dependencies (all parents before children).
 * 2. For each work order (in that order): place it as early as possible after
 *    its dependencies and after the previous order on the same work center,
 *    using shift-aware end date calculation (setup + production time).
 */
import { DateTime } from "luxon";
import type {
  WorkOrder,
  WorkCenter,
  ReflowInput,
  ReflowResult,
  ScheduleChange,
} from "./types";
import { parseUTC, calculateEndDateWithShifts, toISO, nextWorkStart } from "../utils/date-utils";
import { validateSchedule } from "./constraint-checker";

/**
 * DAG: Build dependency graph and return work order ids in topological order.
 * Orders with no dependencies first, then orders whose parents are already placed.
 * Throws if there is a cycle (circular dependency).
 */
function topologicalOrder(workOrders: WorkOrder[]): string[] {
  const byId = new Map(workOrders.map((o) => [o.docId, o]));
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();

  for (const o of workOrders) {
    inDegree.set(o.docId, o.data.dependsOnWorkOrderIds.length);
    for (const parentId of o.data.dependsOnWorkOrderIds) {
      const list = children.get(parentId) ?? [];
      list.push(o.docId);
      children.set(parentId, list);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id);
  }
  const result: string[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    result.push(id);
    for (const childId of children.get(id) ?? []) {
      const d = inDegree.get(childId)! - 1;
      inDegree.set(childId, d);
      if (d === 0) queue.push(childId);
    }
  }

  if (result.length !== workOrders.length) {
    throw new Error(
      "Reflow: circular dependency detected among work orders"
    );
  }
  return result;
}

/**
 * Last end time per work center (after placing orders).
 * When no order has been placed yet on a center, use scheduleFloor so we don't schedule in the past.
 */
function getNextAvailableStart(
  workCenterId: string,
  lastEndByCenter: Map<string, DateTime>,
  workCenters: WorkCenter[],
  scheduleFloor: DateTime
): DateTime {
  const wc = workCenters.find((c) => c.docId === workCenterId);
  if (!wc) throw new Error(`Work center ${workCenterId} not found`);
  const existingEnd = lastEndByCenter.get(workCenterId);
  const from = existingEnd ?? scheduleFloor;
  return nextWorkStart(from, wc.data.shifts, wc.data.maintenanceWindows);
}

export class ReflowService {
  /**
   * Run reflow on the given work orders and work centers.
   * Maintenance orders are not moved; all others are rescheduled.
   */
  reflow(input: ReflowInput): ReflowResult {
    const { workOrders, workCenters } = input;
    const byId = new Map(workOrders.map((o) => [o.docId, o]));
    const orderIds = topologicalOrder(workOrders);
    const lastEndByCenter = new Map<string, DateTime>();
    const changes: ScheduleChange[] = [];
    const explanation: string[] = [];
    const updated: WorkOrder[] = [];

    // Floor for "next available": earliest start in input so we don't schedule in 1970
    const scheduleFloor = workOrders.length
      ? workOrders.reduce((earliest, o) => {
          const t = parseUTC(o.data.startDate);
          return t < earliest ? t : earliest;
        }, parseUTC(workOrders[0].data.startDate))
      : DateTime.utc();

    for (const orderId of orderIds) {
      const order = byId.get(orderId)!;
      const wc = workCenters.find((c) => c.docId === order.data.workCenterId);
      if (!wc) {
        throw new Error(
          `Work center ${order.data.workCenterId} for order ${order.data.workOrderNumber} not found`
        );
      }

      let candidateStart: DateTime;
      let newEnd: DateTime;

      if (order.data.isMaintenance) {
        // Maintenance orders cannot be rescheduled: keep original start/end
        candidateStart = parseUTC(order.data.startDate);
        newEnd = parseUTC(order.data.endDate);
      } else {
        // Earliest start = max(dependency ends, next free slot on work center)
        let afterDeps = DateTime.fromMillis(0, { zone: "utc" });
        for (const parentId of order.data.dependsOnWorkOrderIds) {
          const parent = byId.get(parentId);
          if (!parent) continue;
          const parentEnd = parseUTC(parent.data.endDate);
          if (parentEnd > afterDeps) afterDeps = parentEnd;
        }
        const afterCenter = getNextAvailableStart(
          order.data.workCenterId,
          lastEndByCenter,
          workCenters,
          scheduleFloor
        );
        candidateStart =
          afterDeps > afterCenter ? afterDeps : afterCenter;
        // Setup time (if any) counts as working time within shifts, then production duration.
        const totalWorkingMinutes =
          (order.data.setupTimeMinutes ?? 0) + order.data.durationMinutes;
        newEnd = calculateEndDateWithShifts(
          candidateStart,
          totalWorkingMinutes,
          wc.data.shifts,
          wc.data.maintenanceWindows
        );
      }

      const newStartISO = toISO(candidateStart);
      const newEndISO = toISO(newEnd);
      const prevStart = order.data.startDate;
      const prevEnd = order.data.endDate;

      const updatedOrder: WorkOrder = {
        ...order,
        data: {
          ...order.data,
          startDate: newStartISO,
          endDate: newEndISO,
        },
      };
      updated.push(updatedOrder);
      lastEndByCenter.set(order.data.workCenterId, newEnd);

      if (prevStart !== newStartISO || prevEnd !== newEndISO) {
        let reason = "";
        if (order.data.isMaintenance) {
          reason = "Maintenance order (unchanged)";
        } else {
          const reasons: string[] = [];
          if (order.data.dependsOnWorkOrderIds.length > 0)
            reasons.push("dependency");
          reasons.push("work center sequencing");
          reason = reasons.join(", ");
        }
        changes.push({
          workOrderNumber: order.data.workOrderNumber,
          workOrderId: order.docId,
          previousStart: prevStart,
          previousEnd: prevEnd,
          newStart: newStartISO,
          newEnd: newEndISO,
          reason,
        });
        explanation.push(
          `${order.data.workOrderNumber}: moved from ${prevStart}–${prevEnd} to ${newStartISO}–${newEndISO} (${reason})`
        );
      }
    }

    const validation = validateSchedule(updated, workCenters);
    if (!validation.valid) {
      throw new Error(
        "Reflow produced invalid schedule: " +
          validation.violations.map((v) => v.message).join("; ")
      );
    }

    // Optimization metrics: total delay and number of orders affected
    let totalDelayMinutes = 0;
    for (const c of changes) {
      const prevEndMs = parseUTC(c.previousEnd).toMillis();
      const newEndMs = parseUTC(c.newEnd).toMillis();
      totalDelayMinutes += (newEndMs - prevEndMs) / (60 * 1000);
    }
    // @upgrade: utilizationPercent = (total working minutes across orders) / (available shift minutes in planning window)

    return {
      updatedWorkOrders: updated,
      changes,
      explanation,
      valid: true,
      totalDelayMinutes,
      numberOfOrdersAffected: changes.length,
    };
  }
}
