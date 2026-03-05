/**
 * Shared document envelope - all entities use this structure.
 */
export interface Document<T = unknown> {
  docId: string;
  docType: string;
  data: T;
}

export interface WorkOrderData {
  workOrderNumber: string;
  manufacturingOrderId: string;
  workCenterId: string;
  startDate: string;
  endDate: string;
  durationMinutes: number;
  /** @upgrade: Setup time before production; counts as working time within shifts. When set, total working time = setupTimeMinutes + durationMinutes. */
  setupTimeMinutes?: number;
  isMaintenance: boolean;
  dependsOnWorkOrderIds: string[];
}

export type WorkOrder = Document<WorkOrderData>;

export interface Shift {
  dayOfWeek: number; // 0-6, Sunday = 0
  startHour: number;
  endHour: number;
}

export interface MaintenanceWindow {
  startDate: string;
  endDate: string;
  reason?: string;
}

export interface WorkCenterData {
  name: string;
  shifts: Shift[];
  maintenanceWindows: MaintenanceWindow[];
}

export type WorkCenter = Document<WorkCenterData>;

export interface ManufacturingOrderData {
  manufacturingOrderNumber: string;
  itemId: string;
  quantity: number;
  dueDate: string;
}

export type ManufacturingOrder = Document<ManufacturingOrderData>;

/** Input to the reflow algorithm */
export interface ReflowInput {
  workOrders: WorkOrder[];
  workCenters: WorkCenter[];
  manufacturingOrders: ManufacturingOrder[];
}

/** Single change record: what moved and why */
export interface ScheduleChange {
  workOrderNumber: string;
  workOrderId: string;
  previousStart: string;
  previousEnd: string;
  newStart: string;
  newEnd: string;
  reason: string;
}

/** Result of running reflow */
export interface ReflowResult {
  updatedWorkOrders: WorkOrder[];
  changes: ScheduleChange[];
  explanation: string[];
  valid: boolean;
  /** Total delay introduced: sum of (new_end - original_end) in minutes for each changed order. */
  totalDelayMinutes?: number;
  /** Number of work orders whose start or end date changed. */
  numberOfOrdersAffected?: number;
  /** @upgrade: Utilization = total working minutes / total available shift minutes per work center. */
  utilizationPercent?: number;
}

/** Internal: work order with parsed dates for algorithm */
export interface WorkOrderWithDates extends WorkOrder {
  _start: number; // Unix ms
  _end: number;
}
