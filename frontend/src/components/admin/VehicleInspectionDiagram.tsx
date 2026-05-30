import { useState } from 'react';
import { clsx } from 'clsx';
import { useI18n } from '@/features/i18n';
import {
  VEHICLE_INSPECTION_PARTS,
  type VehicleInspectionPartId,
  type VehiclePartCondition,
  type VehiclePartInspection,
} from '@/lib/vehicleInspection';
import { Select } from '@/components/ui/Select';

interface VehicleInspectionDiagramProps {
  value: VehiclePartInspection[];
  onChange: (value: VehiclePartInspection[]) => void;
  disabled?: boolean;
}

export function VehicleInspectionDiagram({ value, onChange, disabled }: VehicleInspectionDiagramProps) {
  const { t } = useI18n();
  const [activePartId, setActivePartId] = useState<VehicleInspectionPartId | null>(null);

  const byPartId = new Map(value.map((item) => [item.partId, item]));
  const activeEntry = activePartId ? byPartId.get(activePartId) : undefined;

  const upsertPart = (partId: VehicleInspectionPartId, patch: Partial<VehiclePartInspection>) => {
    const existing = byPartId.get(partId);
    const next: VehiclePartInspection = {
      partId,
      note: patch.note ?? existing?.note ?? '',
      condition: patch.condition ?? existing?.condition ?? 'OK',
    };
    const without = value.filter((item) => item.partId !== partId);
    if (!next.note.trim()) {
      onChange(without);
      return;
    }
    onChange([...without, next]);
  };

  const removePart = (partId: string) => {
    onChange(value.filter((item) => item.partId !== partId));
    if (activePartId === partId) setActivePartId(null);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t('admin.vehicleInspectionHint')}</p>
      <div className="relative mx-auto aspect-[1408/768] w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-gradient-to-b from-page to-card shadow-soft">
        <img
          src="/car-topdown.svg"
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 h-full w-full object-contain"
        />
        {VEHICLE_INSPECTION_PARTS.map((part) => {
          const marked = byPartId.has(part.id);
          const isActive = activePartId === part.id;
          return (
            <button
              key={part.id}
              type="button"
              disabled={disabled}
              title={t(`vehicleParts.${part.id}`)}
              onClick={() => setActivePartId(part.id)}
              className={clsx(
                'absolute z-10 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 text-[10px] font-bold transition-all',
                marked
                  ? 'border-brand-500 bg-brand-500 text-white shadow-md'
                  : 'border-line bg-card text-muted hover:border-brand-400 hover:bg-brand-50 dark:hover:bg-brand-500/10',
                isActive && 'ring-2 ring-brand-400 ring-offset-2 ring-offset-page scale-110',
                disabled && 'cursor-not-allowed opacity-60',
              )}
              style={{ left: `${part.x}%`, top: `${part.y}%` }}
            >
              {marked ? '✓' : '+'}
            </button>
          );
        })}
      </div>
      {activePartId ? (
        <div className="rounded-xl border border-line bg-page p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h4 className="font-semibold text-fg">{t(`vehicleParts.${activePartId}`)}</h4>
            {activeEntry ? (
              <button
                type="button"
                className="text-xs text-red-600 hover:underline dark:text-red-400"
                disabled={disabled}
                onClick={() => removePart(activePartId)}
              >
                {t('admin.clearPartInspection')}
              </button>
            ) : null}
          </div>
          <label className="mb-2 block text-xs font-medium text-muted">
            {t('admin.partCondition')}
          </label>
          <Select
            value={activeEntry?.condition ?? 'OK'}
            disabled={disabled}
            onChange={(e) =>
              upsertPart(activePartId, {
                condition: e.target.value as VehiclePartCondition,
                note: activeEntry?.note ?? '',
              })
            }
            className="mb-3 w-full max-w-xs py-1.5"
          >
            <option value="OK">{t('admin.partConditionOk')}</option>
            <option value="ATTENTION">{t('admin.partConditionAttention')}</option>
            <option value="REPLACED">{t('admin.partConditionReplaced')}</option>
          </Select>
          <label className="mb-1 block text-xs font-medium text-muted">
            {t('admin.partWorkNote')}
          </label>
          <textarea
            rows={3}
            disabled={disabled}
            value={activeEntry?.note ?? ''}
            onChange={(e) =>
              upsertPart(activePartId, {
                note: e.target.value,
                condition: activeEntry?.condition ?? 'OK',
              })
            }
            placeholder={t('admin.partWorkNotePlaceholder')}
            className="w-full rounded-lg border border-line bg-card px-3 py-2 text-sm text-fg placeholder:text-faint focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          />
        </div>
      ) : (
        <p className="text-center text-xs text-faint">{t('admin.vehicleInspectionSelectPart')}</p>
      )}
      {value.length > 0 ? (
        <ul className="space-y-2 rounded-xl border border-line bg-card/50 p-3 text-sm">
          {value.map((item) => (
            <li key={item.partId}>
              <button
                type="button"
                className="w-full text-left hover:text-brand-600"
                onClick={() => setActivePartId(item.partId as VehicleInspectionPartId)}
              >
                <span className="font-medium text-fg">{t(`vehicleParts.${item.partId}`)}</span>
                {item.condition ? (
                  <span className="ml-2 text-xs text-muted">
                    (
                    {item.condition === 'OK'
                      ? t('admin.partConditionOk')
                      : item.condition === 'ATTENTION'
                        ? t('admin.partConditionAttention')
                        : t('admin.partConditionReplaced')}
                    )
                  </span>
                ) : null}
                <span className="mt-0.5 block text-muted line-clamp-2">{item.note}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
