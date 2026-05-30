import { useState } from 'react';
import { clsx } from 'clsx';
import { useI18n } from '@/features/i18n';
import {
  VEHICLE_INSPECTION_PARTS,
  type VehiclePartCondition,
  type VehiclePartInspection,
} from '@/lib/vehicleInspection';

interface VehicleInspectionResultProps {
  inspections: VehiclePartInspection[];
}

const CONDITION_STYLES: Record<
  VehiclePartCondition,
  { marker: string; badge: string }
> = {
  OK: {
    marker: 'border-emerald-500 bg-emerald-500 text-white',
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  ATTENTION: {
    marker: 'border-amber-500 bg-amber-500 text-white',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  },
  REPLACED: {
    marker: 'border-red-500 bg-red-500 text-white',
    badge: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  },
};

function conditionLabel(t: (k: string) => string, condition: VehiclePartCondition): string {
  switch (condition) {
    case 'ATTENTION':
      return t('admin.partConditionAttention');
    case 'REPLACED':
      return t('admin.partConditionReplaced');
    default:
      return t('admin.partConditionOk');
  }
}

export function VehicleInspectionResult({ inspections }: VehicleInspectionResultProps) {
  const { t } = useI18n();
  const [activePartId, setActivePartId] = useState<string | null>(null);
  const byPartId = new Map(inspections.map((item) => [item.partId, item]));

  return (
    <div className="space-y-4">
      <div className="relative mx-auto aspect-[1408/768] w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-page to-card shadow-soft">
        <img
          src="/car-topdown.svg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
        {VEHICLE_INSPECTION_PARTS.map((part) => {
          const entry = byPartId.get(part.id);
          const inspected = Boolean(entry);
          const condition = entry?.condition ?? 'OK';
          const isActive = activePartId === part.id;
          return (
            <button
              key={part.id}
              type="button"
              disabled={!inspected}
              title={t(`vehicleParts.${part.id}`)}
              onClick={() => setActivePartId(part.id)}
              className={clsx(
                'absolute z-10 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 text-[10px] font-bold transition-all',
                inspected
                  ? `${CONDITION_STYLES[condition].marker} shadow-md`
                  : 'cursor-default border-line bg-card/70 text-faint',
                isActive && 'ring-2 ring-brand-400 ring-offset-2 ring-offset-page scale-110',
              )}
              style={{ left: `${part.x}%`, top: `${part.y}%` }}
            >
              {inspected ? '✓' : '·'}
            </button>
          );
        })}
      </div>
      {inspections.length > 0 ? (
        <ul className="space-y-3 rounded-xl border border-line bg-page p-4 text-sm">
          {inspections.map((item) => {
            const condition = item.condition ?? 'OK';
            const isActive = activePartId === item.partId;
            return (
              <li
                key={item.partId}
                className={clsx(
                  'border-b border-line pb-3 last:border-0 last:pb-0',
                  isActive && 'rounded-lg bg-brand-50/60 px-2 dark:bg-brand-500/10',
                )}
              >
                <button
                  type="button"
                  className="flex w-full flex-wrap items-center gap-2 text-left"
                  onClick={() => setActivePartId(item.partId)}
                >
                  <span className="font-medium text-fg">{t(`vehicleParts.${item.partId}`)}</span>
                  <span
                    className={clsx(
                      'rounded-full px-2 py-0.5 text-xs font-medium',
                      CONDITION_STYLES[condition].badge,
                    )}
                  >
                    {conditionLabel(t, condition)}
                  </span>
                </button>
                <p className="mt-1 whitespace-pre-wrap text-muted">{item.note}</p>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
