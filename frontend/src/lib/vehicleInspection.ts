export const VEHICLE_INSPECTION_SERVICE_CODES = new Set(['DIAG', 'SERVIS_PLOT']);

// Coordinates are percentages over a top-down car (front = LEFT, rear = RIGHT).
export const VEHICLE_INSPECTION_PARTS = [
  { id: 'FRONT', x: 10, y: 50 }, // front bumper (left end)
  { id: 'ENGINE', x: 22, y: 50 }, // engine bay / hood
  { id: 'WHEELS', x: 26, y: 24 }, // front-right wheel (top-left)
  { id: 'BRAKES', x: 75, y: 80 }, // rear-left wheel (bottom-right)
  { id: 'BACK', x: 90, y: 50 }, // rear bumper (right end)
  { id: 'RIGHT', x: 50, y: 25 }, // right side (top flank)
  { id: 'LEFT', x: 50, y: 74 }, // left side (bottom flank)
] as const;

export type VehicleInspectionPartId = (typeof VEHICLE_INSPECTION_PARTS)[number]['id'];

export type VehiclePartCondition = 'OK' | 'ATTENTION' | 'REPLACED';

export interface VehiclePartInspection {
  partId: string;
  note: string;
  condition?: VehiclePartCondition;
}

export function requiresVehicleInspection(serviceTypeCode: string | undefined): boolean {
  if (!serviceTypeCode) return false;
  return VEHICLE_INSPECTION_SERVICE_CODES.has(serviceTypeCode);
}
