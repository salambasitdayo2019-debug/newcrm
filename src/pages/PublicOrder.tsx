import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import type { PublicForm } from '../lib/types';
import OrderFormView from '../components/OrderFormView';

export default function PublicOrder() {
  const { slug = '' } = useParams();
  const [form, setForm] = useState<PublicForm | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    let cancelled = false;
    setState('loading');
    supabase.rpc('get_public_form', { p_slug: slug }).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) return setState('unavailable');
      setForm(data as PublicForm);
      setState('ready');
    });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6 sm:py-10">
      {state === 'loading' && <div className="flex justify-center py-24 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" aria-label="Loading" /></div>}
      {state === 'unavailable' && (
        <div className="mx-auto mt-16 max-w-md rounded-2xl border border-gray-100 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-navy-950">This order form is not available</h1>
          <p className="mt-2 text-sm text-navy-500">The link may be wrong, or the product is no longer on sale. Please contact the seller.</p>
        </div>
      )}
      {state === 'ready' && form && <OrderFormView form={form} />}
    </div>
  );
}
