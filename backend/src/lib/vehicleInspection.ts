export const VEHICLE_INSPECTION_SERVICE_CODES = new Set(['DIAG', 'SERVIS_PLOT']);

export const VEHICLE_INSPECTION_PART_IDS = [
  'BRAKES',
  'WHEELS',
  'ENGINE',
  'FRONT',
  'BACK',
  'LEFT',
  'RIGHT',
] as const;

export type VehicleInspectionPartId = (typeof VEHICLE_INSPECTION_PART_IDS)[number];

export type VehiclePartCondition = 'OK' | 'ATTENTION' | 'REPLACED';

export interface VehiclePartInspectionInput {
  partId: string;
  note: string;
  condition?: VehiclePartCondition;
}

export function requiresVehicleInspection(serviceTypeCode: string | undefined): boolean {
  if (!serviceTypeCode) return false;
  return VEHICLE_INSPECTION_SERVICE_CODES.has(serviceTypeCode);
}

export function normalizePartInspections(
  items: VehiclePartInspectionInput[] | undefined,
): VehiclePartInspectionInput[] {
  if (!items?.length) return [];
  const allowed = new Set<string>(VEHICLE_INSPECTION_PART_IDS);
  const seen = new Set<string>();
  const result: VehiclePartInspectionInput[] = [];
  for (const item of items) {
    if (!allowed.has(item.partId) || seen.has(item.partId)) continue;
    const note = item.note?.trim() ?? '';
    if (!note) continue;
    seen.add(item.partId);
    result.push({
      partId: item.partId,
      note,
      ...(item.condition ? { condition: item.condition } : {}),
    });
  }
  return result;
}
