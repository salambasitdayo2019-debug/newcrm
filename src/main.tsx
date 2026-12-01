import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('The app root element is missing');
}

const root = createRoot(rootElement);
const hasSupabaseConfig =
  Boolean(import.meta.env.VITE_SUPABASE_URL) &&
  Boolean(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);

if (!hasSupabaseConfig) {
  root.render(
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-slate-900">
      <section className="max-w-xl rounded-xl bg-white p-8 shadow-sm" role="alert">
        <h1 className="text-xl font-semibold">Deployment configuration is missing</h1>
        <p className="mt-3 text-sm leading-6 text-slate-600">
          Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to this
          Vercel project under Settings → Environment Variables, then redeploy. These values must
          be available during the build.
        </p>
      </section>
    </main>,
  );
} else {
  void import('./App').then(({ default: App }) => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
}
