import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Loader2, Pencil, Plus, Power, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { manageStaff } from '../lib/staffApi';
import { formatDateTime } from '../lib/format';
import type { Profile } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/PageHeader';
import { Modal } from '../components/Modal';

type Dialog =
  | { kind: 'create' }
  | { kind: 'edit'; user: Profile }
  | { kind: 'reset'; user: Profile }
  | { kind: 'toggle'; user: Profile }
  | null;

const randomPassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint32Array(12));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
};

function ErrorText({ text }: { text: string | null }) {
  return text ? <p role="alert" className="mb-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{text}</p> : null;
}

export default function UserManagement() {
  const { profile: me } = useAuth();
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: true });
    setUsers((data ?? []) as Profile[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const done = (message: string) => {
    setDialog(null);
    setToast(message);
    void load();
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <>
      <PageHeader
        title="User Management"
        subtitle="Create staff accounts and control who can sign in."
        action={
          <button className="btn-primary" onClick={() => setDialog({ kind: 'create' })}>
            <Plus className="h-4 w-4" /> Add staff
          </button>
        }
      />

      {toast && <p role="status" className="mb-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">{toast}</p>}

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-gray-100 bg-gray-50/60 text-navy-500">
            <tr>
              <th className="px-5 py-3 font-medium">Name</th>
              <th className="px-5 py-3 font-medium">Role</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Created</th>
              <th className="px-5 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading && (
              <tr><td colSpan={5} className="px-5 py-10 text-center text-navy-500"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
            )}
            {users.map((u) => {
              const isAdminRow = u.role === 'admin';
              return (
                <tr key={u.id}>
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-navy-950">{u.full_name}</p>
                    <p className="text-xs text-navy-500">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5 capitalize">{u.role}</td>
                  <td className="px-5 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${u.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-navy-500'}`}>
                      {u.is_active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 text-navy-500">{formatDateTime(u.created_at)}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex justify-end gap-1">
                      <button className="rounded-lg p-2 text-navy-500 hover:bg-gray-100 hover:text-navy-900" title="Edit name" aria-label={`Edit ${u.full_name}`} onClick={() => setDialog({ kind: 'edit', user: u })}>
                        <Pencil className="h-4 w-4" />
                      </button>
                      {!isAdminRow && (
                        <>
                          <button className="rounded-lg p-2 text-navy-500 hover:bg-gray-100 hover:text-navy-900" title="Reset access" aria-label={`Reset access for ${u.full_name}`} onClick={() => setDialog({ kind: 'reset', user: u })}>
                            <KeyRound className="h-4 w-4" />
                          </button>
                          <button
                            className={`rounded-lg p-2 hover:bg-gray-100 ${u.is_active ? 'text-red-600' : 'text-emerald-600'}`}
                            title={u.is_active ? 'Deactivate' : 'Activate'}
                            aria-label={`${u.is_active ? 'Deactivate' : 'Activate'} ${u.full_name}`}
                            disabled={u.id === me?.id}
                            onClick={() => setDialog({ kind: 'toggle', user: u })}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {dialog?.kind === 'create' && <CreateDialog onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'edit' && <EditDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'reset' && <ResetDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
      {dialog?.kind === 'toggle' && <ToggleDialog user={dialog.user} onClose={() => setDialog(null)} onDone={done} />}
    </>
  );
}

function useAction(run: () => Promise<string>, onDone: (m: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onDone(await run());
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

function CreateDialog({ onClose, onDone }: { onClose: () => void; onDone: (m: string) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(randomPassword());
  const { busy, error, submit } = useAction(async () => {
    await manageStaff({ action: 'create', full_name: name, email, password });
    return `Account created for ${name}. Share the password with them securely.`;
  }, onDone);

  return (
    <Modal title="Add staff member" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorText text={error} />
        <div className="space-y-4">
          <div><label htmlFor="cn" className="label">Full name</label><input id="cn" required value={name} onChange={(e) => setName(e.target.value)} className="input" /></div>
          <div><label htmlFor="ce" className="label">Email</label><input id="ce" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="input" /></div>
          <div>
            <label htmlFor="cp" className="label">Temporary password</label>
            <div className="flex gap-2">
              <input id="cp" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input font-mono" />
              <button type="button" className="btn-secondary px-3" onClick={() => setPassword(randomPassword())} aria-label="Generate password"><RefreshCw className="h-4 w-4" /></button>
            </div>
            <p className="mt-1.5 text-xs text-navy-500">Staff can change it after signing in from Settings.</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Create account</button>
        </div>
      </form>
    </Modal>
  );
}

function EditDialog({ user, onClose, onDone }: { user: Profile; onClose: () => void; onDone: (m: string) => void }) {
  const [name, setName] = useState(user.full_name);
  const { busy, error, submit } = useAction(async () => {
    await manageStaff({ action: 'update', user_id: user.id, full_name: name });
    return 'Name updated.';
  }, onDone);
  return (
    <Modal title="Edit staff member" onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorText text={error} />
        <label htmlFor="en" className="label">Full name</label>
        <input id="en" required value={name} onChange={(e) => setName(e.target.value)} className="input" />
        <p className="mt-1.5 text-xs text-navy-500">{user.email}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save changes</button>
        </div>
      </form>
    </Modal>
  );
}

function ResetDialog({ user, onClose, onDone }: { user: Profile; onClose: () => void; onDone: (m: string) => void }) {
  const [mode, setMode] = useState<'email' | 'password'>('email');
  const [password, setPassword] = useState(randomPassword());
  const { busy, error, submit } = useAction(async () => {
    if (mode === 'email') {
      await manageStaff({ action: 'reset_password', user_id: user.id, redirect_to: window.location.origin });
      return `Password reset email sent to ${user.email}.`;
    }
    await manageStaff({ action: 'reset_password', user_id: user.id, new_password: password });
    return `New password set for ${user.full_name}. Share it with them securely.`;
  }, onDone);

  return (
    <Modal title={`Reset access for ${user.full_name}`} onClose={onClose}>
      <form onSubmit={submit}>
        <ErrorText text={error} />
        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
            <input type="radio" name="mode" checked={mode === 'email'} onChange={() => setMode('email')} className="mt-1" />
            <span><span className="block text-sm font-semibold">Email a reset link</span><span className="text-xs text-navy-500">Sends a secure link to {user.email}.</span></span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3.5 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
            <input type="radio" name="mode" checked={mode === 'password'} onChange={() => setMode('password')} className="mt-1" />
            <span className="w-full">
              <span className="block text-sm font-semibold">Set a new password</span>
              <span className="text-xs text-navy-500">Use this if they cannot receive email.</span>
              {mode === 'password' && (
                <span className="mt-2 flex gap-2">
                  <input required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="input font-mono" aria-label="New password" />
                  <button type="button" className="btn-secondary px-3" onClick={() => setPassword(randomPassword())} aria-label="Generate password"><RefreshCw className="h-4 w-4" /></button>
                </span>
              )}
            </span>
          </label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{mode === 'email' ? 'Send reset link' : 'Set password'}</button>
        </div>
      </form>
    </Modal>
  );
}

function ToggleDialog({ user, onClose, onDone }: { user: Profile; onClose: () => void; onDone: (m: string) => void }) {
  const next = !user.is_active;
  const { busy, error, submit } = useAction(async () => {
    await manageStaff({ action: 'set_active', user_id: user.id, is_active: next });
    return `${user.full_name} ${next ? 'activated' : 'deactivated'}.`;
  }, onDone);
  return (
    <Modal title={next ? 'Activate account' : 'Deactivate account'} onClose={onClose}>
      <ErrorText text={error} />
      <p className="text-sm text-navy-700">
        {next
          ? `${user.full_name} will be able to sign in again.`
          : `${user.full_name} will be signed out and blocked from the CRM. Their order history is kept.`}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className={next ? 'btn-primary' : 'btn-danger'} disabled={busy} onClick={() => void submit()}>
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}{next ? 'Activate' : 'Deactivate'}
        </button>
      </div>
    </Modal>
  );
}
