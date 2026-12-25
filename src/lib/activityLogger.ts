import { supabase } from './supabase';

export async function logActivity(params: {
  patientId: string;
  actorId: string;
  activityType: string;
  title: string;
  details?: string;
}) {
  await supabase.from('activity_logs').insert({
    patient_id: params.patientId,
    actor_id: params.actorId,
    activity_type: params.activityType,
    title: params.title,
    details: params.details || null,
    occurred_at: new Date().toISOString(),
  });
}

export async function logAudit(params: {
  patientId: string;
  actorId: string;
  tableName: string;
  recordId: string;
  action: 'insert' | 'update' | 'delete';
  oldData?: unknown;
  newData?: unknown;
}) {
  await supabase.from('audit_logs').insert({
    patient_id: params.patientId,
    actor_id: params.actorId,
    table_name: params.tableName,
    record_id: params.recordId,
    action: params.action,
    old_data: params.oldData ?? null,
    new_data: params.newData ?? null,
  });
}
