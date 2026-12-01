import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PageHeader } from '../components/PageHeader';

export default function Settings() {
  const { profile } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setMsg({ ok: false, text: 'Password must be at least 8 characters.' });
    if (password !== confirm) return setMsg({ ok: false, text: 'Passwords do not match.' });
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    setPassword('');
    setConfirm('');
    setMsg({ ok: true, text: 'Password updated.' });
  };

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account" />
      <div className="grid max-w-3xl gap-6">
        <section className="card p-6">
          <h2 className="font-semibold text-navy-950">Profile</h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-navy-500">Name</dt><dd className="font-medium">{profile?.full_name}</dd></div>
            <div><dt className="text-navy-500">Email</dt><dd className="break-all font-medium">{profile?.email}</dd></div>
            <div><dt className="text-navy-500">Role</dt><dd className="font-medium capitalize">{profile?.role}</dd></div>
          </dl>
        </section>

        <form onSubmit={submit} className="card p-6">
          <h2 className="font-semibold text-navy-950">Change password</h2>
          {msg && (
            <p role="status" className={`mt-4 rounded-xl px-3.5 py-2.5 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
              {msg.text}
            </p>
          )}
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="np" className="label">New password</label>
              <input id="np" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="cp" className="label">Confirm password</label>
              <input id="cp" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input" />
            </div>
          </div>
          <button type="submit" disabled={busy} className="btn-primary mt-5">
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Update password
          </button>
        </form>
      </div>
    </>
  );
}
