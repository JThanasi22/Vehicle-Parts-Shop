import { Queue } from 'bullmq';
import { COLLECTIONS, getDb } from '../db/client.js';
import { env } from '../config/env.js';
import { buildBrandedEmail, escapeHtml } from '../lib/emailTemplate.js';
import { sendMail } from '../lib/mailer.js';
import { createRedisClient } from '../lib/redis.js';
import type { VehiclePartCondition } from '../lib/vehicleInspection.js';
import { QUEUE_NAME } from './sendInvoiceEmail.js';

const PART_LABELS: Record<string, string> = {
  BRAKES: 'Frenat',
  WHEELS: 'Rrotat',
  ENGINE: 'Motori',
  FRONT: 'Para',
  BACK: 'Prapa',
  LEFT: 'Majtas',
  RIGHT: 'Djathtas',
};

const CONDITION_LABELS: Record<VehiclePartCondition, string> = {
  OK: 'Në rregull',
  ATTENTION: 'Kërkon vëmendje',
  REPLACED: 'U zëvendësua',
};

const CONDITION_COLORS: Record<VehiclePartCondition, string> = {
  OK: '#059669',
  ATTENTION: '#d97706',
  REPLACED: '#dc2626',
};

interface ReportPart {
  partId: string;
  note: string;
  condition: VehiclePartCondition;
}

function readInspections(raw: unknown): ReportPart[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => {
      const row = item as Record<string, unknown>;
      const condition = row.condition as VehiclePartCondition | undefined;
      return {
        partId: String(row.part_id ?? row.partId ?? ''),
        note: String(row.note ?? ''),
        condition: condition && condition in CONDITION_LABELS ? condition : 'OK',
      };
    })
    .filter((item) => item.partId && item.note);
}

function buildInspectionHtml(parts: ReportPart[]): string {
  const rows = parts
    .map((part) => {
      const label = PART_LABELS[part.partId] ?? part.partId;
      const color = CONDITION_COLORS[part.condition];
      return `<tr>
  <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;font-weight:600;color:#111827;vertical-align:top;white-space:nowrap;">${escapeHtml(label)}</td>
  <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;vertical-align:top;white-space:nowrap;">
    <span style="display:inline-block;padding:2px 10px;border-radius:9999px;background:${color}1a;color:${color};font-size:12px;font-weight:600;">${escapeHtml(CONDITION_LABELS[part.condition])}</span>
  </td>
  <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:14px;line-height:1.5;color:#374151;vertical-align:top;">${escapeHtml(part.note)}</td>
</tr>`;
    })
    .join('');

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border:1px solid #e5e7eb;border-radius:8px;border-collapse:separate;border-spacing:0;overflow:hidden;">
  <tr style="background:#f9fafb;">
    <th align="left" style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;text-transform:uppercase;letter-spacing:0.4px;color:#6b7280;">Pjesa</th>
    <th align="left" style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;text-transform:uppercase;letter-spacing:0.4px;color:#6b7280;">Gjendja</th>
    <th align="left" style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:12px;text-transform:uppercase;letter-spacing:0.4px;color:#6b7280;">Shënimi</th>
  </tr>
  ${rows}
</table>`;
}

function buildInspectionText(parts: ReportPart[]): string[] {
  return parts.map((part) => {
    const label = PART_LABELS[part.partId] ?? part.partId;
    return `• ${label} — ${CONDITION_LABELS[part.condition]}: ${part.note}`;
  });
}

let queue: Queue | null = null;

function getQueue(): Queue {
  if (!queue) {
    queue = new Queue(QUEUE_NAME, { connection: createRedisClient() });
  }
  return queue;
}

export async function enqueueSendAppointmentReportEmail(appointmentId: number): Promise<void> {
  await getQueue().add(
    'sendAppointmentReportEmail',
    { appointmentId },
    { attempts: 3, backoff: { type: 'exponential', delay: 5000 } },
  );
}

export async function processSendAppointmentReportEmail(appointmentId: number): Promise<void> {
  const db = getDb();
  const appointment = await db
    .collection(COLLECTIONS.appointments)
    .findOne({ id: appointmentId });
  if (!appointment || appointment.status !== 'DONE') return;

  const user = await db.collection(COLLECTIONS.users).findOne({ id: appointment.user_id });
  if (!user?.email) return;

  const [vehicle, serviceType] = await Promise.all([
    db.collection(COLLECTIONS.vehicles).findOne({ id: appointment.vehicle_id }),
    db.collection(COLLECTIONS.service_types).findOne({ id: appointment.service_type_id }),
  ]);

  const inspections = readInspections(appointment.part_inspections);
  const completionNote = (appointment.completion_note as string | null)?.trim();

  const subject = 'Raporti i shërbimit të automjetit — AutoService';
  const title = 'Shërbimi juaj u përfundua';

  const paragraphs: string[] = ['Shërbimi i automjetit tuaj u krye me sukses. Më poshtë gjeni raportin.'];
  if (vehicle) {
    paragraphs.push(`Automjeti: ${vehicle.make} ${vehicle.model} (${vehicle.year})`);
  }
  if (serviceType?.name) {
    paragraphs.push(`Shërbimi: ${serviceType.name}`);
  }
  if (completionNote) {
    paragraphs.push(`Përmbledhja: ${completionNote}`);
  }

  const hasInspections = inspections.length > 0;
  if (hasInspections) {
    paragraphs.push('Skema e inspektimit — gjendja e secilës pjesë:');
  }

  const appointmentsUrl = `${env.APP_PUBLIC_URL}/appointments`;
  const { html, text } = buildBrandedEmail({
    subject,
    previewText: title,
    title,
    paragraphs,
    bodyHtml: hasInspections ? buildInspectionHtml(inspections) : undefined,
    bodyText: hasInspections ? buildInspectionText(inspections) : undefined,
    cta: { label: 'Shiko raportin online', href: appointmentsUrl },
  });

  await sendMail({ to: user.email as string, subject, text, html });
}
