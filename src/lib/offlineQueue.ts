import { supabase } from './supabase';

export interface QueuedMutation {
  id: string;
  table: 'blood_sugar_readings' | 'meal_logs' | 'medicine_logs';
  payload: Record<string, unknown>;
  createdAt: string;
}

const QUEUE_KEY = 'sugarcare_offline_queue_v1';

export function getOfflineQueue(): QueuedMutation[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function enqueueMutation(
  table: QueuedMutation['table'],
  payload: Record<string, unknown>
): QueuedMutation {
  const item: QueuedMutation = {
    id: crypto.randomUUID(),
    table,
    payload: { ...payload, client_uuid: payload.client_uuid || crypto.randomUUID() },
    createdAt: new Date().toISOString(),
  };
  const queue = getOfflineQueue();
  queue.push(item);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  return item;
}

export async function flushOfflineQueue(): Promise<{ synced: number; failed: number }> {
  if (!navigator.onLine) return { synced: 0, failed: getOfflineQueue().length };
  const queue = getOfflineQueue();
  if (queue.length === 0) return { synced: 0, failed: 0 };

  const remaining: QueuedMutation[] = [];
  let synced = 0;

  for (const item of queue) {
    const { error } = await supabase
      .from(item.table)
      .upsert(item.payload, { onConflict: 'client_uuid', ignoreDuplicates: true });

    if (error) {
      remaining.push(item);
    } else {
      synced += 1;
    }
  }

  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced, failed: remaining.length };
}
