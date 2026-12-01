import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';

type StaffAction =
  | { action: 'create'; email: string; full_name: string; password: string }
  | { action: 'update'; user_id: string; full_name: string }
  | { action: 'set_active'; user_id: string; is_active: boolean }
  | { action: 'reset_password'; user_id: string; new_password?: string; redirect_to?: string };

export async function manageStaff(body: StaffAction): Promise<{ ok: boolean; mode?: string }> {
  const { data, error } = await supabase.functions.invoke('manage-staff', { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null);
      throw new Error(detail?.error ?? 'Request failed');
    }
    throw new Error(error.message);
  }
  return data;
}
