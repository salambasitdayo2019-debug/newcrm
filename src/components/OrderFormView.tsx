import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, ImageOff, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatNGN } from '../lib/format';
import { NIGERIAN_STATES, isValidPhone } from '../lib/nigeria';
import type { PublicForm } from '../lib/types';

interface Result {
  order_number: string;
  product_name: string;
  package_name: string;
  quantity: number;
  total_price: number;
}

/** The customer-facing form. With `preview`, it renders exactly like the live form but cannot submit. */
export default function OrderFormView({ form, preview = false }: { form: PublicForm; preview?: boolean }) {
  const [packageId, setPackageId] = useState(form.packages[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [values, setValues] = useState({ name: '', phone: '', whatsapp: '', email: '', state: '', city: '', address: '', deliveryNote: '', deliveryOption: 'Today', deliveryDate: '', website: '' });
  const [sessionId] = useState(() => preview ? '' : crypto.randomUUID());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [checkoutTrackingError, setCheckoutTrackingError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const checkoutTimer = useRef<number | null>(null);
  const submissionStarted = useRef(false);

  const selected = form.packages.find((p) => p.id === packageId);
  const total = selected ? Number(selected.price) * quantity : 0;
  const set = (k: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value }));

  const saveCheckoutProgress = async (snapshot: typeof values) => {
    const { error } = await supabase.rpc('upsert_checkout_session', {
      p_slug: form.slug,
      p_session_id: sessionId,
      p_customer_name: snapshot.name,
      p_phone: snapshot.phone || null,
      p_whatsapp_phone: snapshot.whatsapp || null,
      p_email: snapshot.email || null,
    });
    setCheckoutTrackingError(Boolean(error));
    return !error;
  };

  useEffect(() => {
    if (preview || sessionId === '') return;
    void supabase.rpc('process_expired_checkouts');
  }, [preview, sessionId]);

  useEffect(() => {
    if (preview || sessionId === '' || values.name.trim().length < 2 || submissionStarted.current) return;
    checkoutTimer.current = window.setTimeout(() => {
      void saveCheckoutProgress(values);
    }, 500);
    return () => {
      if (checkoutTimer.current !== null) window.clearTimeout(checkoutTimer.current);
    };
  }, [preview, sessionId, form.slug, values.name, values.phone, values.whatsapp, values.email]);

  const validate = () => {
    const e: Record<string, string> = {};
    if (!packageId) e.package = 'Choose a package.';
    if (values.name.trim().length < 2) e.name = 'Enter your full name.';
    else if (values.name.toLowerCase().includes('test')) e.name = 'Orders containing "test" in the customer name are automatically removed.';
    if (!isValidPhone(values.phone)) e.phone = 'Enter 11 digits starting with 0, or an international number with up to 15 digits after +.';
    if (values.whatsapp.trim() && !isValidPhone(values.whatsapp)) e.whatsapp = 'Enter a valid WhatsApp number.';
    if (values.email.trim() && !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(values.email.trim())) e.email = 'Enter a valid email address.';
    if (values.deliveryOption === 'Specific Date' && !values.deliveryDate) e.deliveryDate = 'Choose a preferred delivery date.';
    if (!values.state) e.state = 'Choose your state.';
    if (values.city.trim().length < 2) e.city = 'Enter your city.';
    if (values.address.trim().length < 5) e.address = 'Enter your full delivery address.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (preview) return;
    if (values.website) return; // honeypot: real customers never see this field
    if (!validate()) return;
    submissionStarted.current = true;
    if (checkoutTimer.current !== null) window.clearTimeout(checkoutTimer.current);
    setBusy(true);
    setSubmitError(null);
    await saveCheckoutProgress(values);
    const { data, error } = await supabase.rpc('submit_public_order_payload', {
      p_payload: {
        slug: form.slug,
        package_id: packageId,
        quantity,
        customer_name: values.name,
        phone: values.phone,
        whatsapp_phone: values.whatsapp || null,
        email: values.email || null,
        state: values.state,
        city: values.city,
        delivery_address: values.address,
        delivery_note: values.deliveryNote || null,
        delivery_option: values.deliveryOption,
        delivery_date: values.deliveryOption === 'Specific Date' ? values.deliveryDate : null,
        checkout_session_id: sessionId,
      },
    });
    setBusy(false);
    if (error) {
      submissionStarted.current = false;
      return setSubmitError(error.message || 'We could not place your order. Please try again.');
    }
    setResult(data as Result);
  };

  if (result) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-gray-100 bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
        <h1 className="mt-4 text-2xl font-bold text-navy-950">Order received</h1>
        <p className="mt-2 text-sm text-navy-500">Thank you, we will call you shortly to confirm your order and delivery.</p>
        <dl className="mt-6 space-y-2 rounded-xl bg-gray-50 p-4 text-left text-sm">
          <div className="flex justify-between"><dt className="text-navy-500">Order number</dt><dd className="font-semibold">{result.order_number}</dd></div>
          <div className="flex justify-between"><dt className="text-navy-500">Product</dt><dd className="font-medium">{result.product_name}</dd></div>
          <div className="flex justify-between"><dt className="text-navy-500">Package</dt><dd className="font-medium">{result.package_name} × {result.quantity}</dd></div>
          <div className="flex justify-between border-t border-gray-200 pt-2"><dt className="text-navy-500">Total</dt><dd className="font-bold">{formatNGN(result.total_price)}</dd></div>
        </dl>
      </div>
    );
  }

  const err = (k: string) => (errors[k] ? <p className="mt-1 text-xs text-red-600">{errors[k]}</p> : null);

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-2xl overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      {form.product.image_url ? (
        <img src={form.product.image_url} alt={form.product.name} className="h-56 w-full object-cover sm:h-72" />
      ) : (
        <div className="flex h-40 items-center justify-center bg-gray-50 text-navy-400"><ImageOff className="h-8 w-8" /></div>
      )}

      <div className="p-6 sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight text-navy-950">{form.form_name}</h1>
        {(form.description || form.product.description) && (
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-navy-500">{form.description || form.product.description}</p>
        )}

        <fieldset className="mt-7">
          <legend className="label">Choose a package</legend>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {form.packages.map((p) => (
              <label key={p.id} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-200 p-3.5 has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                <span className="flex items-center gap-3">
                  <input type="radio" name="package" value={p.id} checked={packageId === p.id} onChange={() => setPackageId(p.id)} />
                  <span className="text-sm font-semibold">{p.package_name}</span>
                </span>
                <span className="text-sm font-bold text-brand-700">{formatNGN(p.price)}</span>
              </label>
            ))}
          </div>
          {form.packages.length === 0 && <p className="text-sm text-navy-500">No packages are available right now.</p>}
          {err('package')}
        </fieldset>

        <div className="mt-5">
          <label htmlFor="qty" className="label">Quantity</label>
          <div className="flex items-center gap-3">
            <button type="button" className="btn-secondary h-10 w-10 px-0" onClick={() => setQuantity((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">−</button>
            <input id="qty" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(Math.min(50, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))} className="input w-16 text-center" />
            <button type="button" className="btn-secondary h-10 w-10 px-0" onClick={() => setQuantity((q) => Math.min(50, q + 1))} aria-label="Increase quantity">+</button>
            <span className="text-xs text-navy-500">of the selected package</span>
          </div>
        </div>

        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="f-name" className="label">Full name</label>
            <input id="f-name" autoComplete="name" value={values.name} onChange={set('name')} className="input" />{err('name')}
          </div>
          <div>
            <label htmlFor="f-phone" className="label">Phone number</label>
            <input id="f-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'f-phone-error' : undefined} value={values.phone} onChange={set('phone')} className="input" />
            {errors.phone && <p id="f-phone-error" role="alert" className="mt-1 text-xs text-red-600">{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="f-whatsapp" className="label">WhatsApp number <span className="font-normal text-navy-400">(optional)</span></label>
            <input id="f-whatsapp" type="tel" value={values.whatsapp} onChange={set('whatsapp')} className="input" />{err('whatsapp')}
          </div>
          <div>
            <label htmlFor="f-email" className="label">Email address <span className="font-normal text-navy-400">(optional)</span></label>
            <input id="f-email" type="email" autoComplete="email" value={values.email} onChange={set('email')} className="input" />{err('email')}
          </div>
          <div>
            <label htmlFor="f-state" className="label">State</label>
            <select id="f-state" value={values.state} onChange={set('state')} className="input">
              <option value="">Select state</option>
              {NIGERIAN_STATES.map((s) => <option key={s}>{s}</option>)}
            </select>{err('state')}
          </div>
          <div>
            <label htmlFor="f-city" className="label">City</label>
            <input id="f-city" autoComplete="address-level2" value={values.city} onChange={set('city')} className="input" />{err('city')}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="f-addr" className="label">Full delivery address</label>
            <textarea id="f-addr" rows={3} autoComplete="street-address" value={values.address} onChange={set('address')} className="input" />{err('address')}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="f-delivery-note" className="label">Delivery note <span className="font-normal text-navy-400">(optional)</span></label>
            <textarea id="f-delivery-note" rows={2} maxLength={500} value={values.deliveryNote} onChange={set('deliveryNote')} className="input" />
          </div>
          <div>
            <label htmlFor="f-delivery-option" className="label">Preferred delivery time</label>
            <select id="f-delivery-option" value={values.deliveryOption} onChange={set('deliveryOption')} className="input">
              <option>Today</option>
              <option>Tomorrow</option>
              <option>Specific Date</option>
            </select>
          </div>
          {values.deliveryOption === 'Specific Date' && (
            <div>
              <label htmlFor="f-delivery-date" className="label">Preferred delivery date</label>
              <input id="f-delivery-date" type="date" min={new Date().toISOString().slice(0, 10)} value={values.deliveryDate} onChange={set('deliveryDate')} className="input" />
              {err('deliveryDate')}
            </div>
          )}
          {/* honeypot */}
          <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={values.website} onChange={set('website')} className="absolute -left-[9999px] h-0 w-0 opacity-0" name="website" />
        </div>

        <div className="mt-7 flex items-center justify-between rounded-xl bg-gray-50 px-4 py-3.5">
          <span className="text-sm text-navy-500">Order total</span>
          <span className="text-xl font-bold text-navy-950">{formatNGN(total)}</span>
        </div>

        {submitError && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{submitError}</p>}
        {checkoutTrackingError && <p role="status" className="mt-4 text-xs text-amber-700">Checkout recovery tracking is temporarily unavailable. You can still submit your order.</p>}

        <button type="submit" disabled={busy || preview || form.packages.length === 0} className="btn-primary mt-5 w-full py-3 text-base">
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {preview ? 'Submit Order (disabled in preview)' : 'Submit Order'}
        </button>
        <p className="mt-3 text-center text-xs text-navy-400">Payment is made on delivery unless we tell you otherwise.</p>
      </div>
    </form>
  );
}
