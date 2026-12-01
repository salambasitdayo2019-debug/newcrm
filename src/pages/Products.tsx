import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, Copy, Eye, ImageOff, Link2, Loader2, MessageCircle, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { formatNGN } from '../lib/format';
import { slugify } from '../lib/nigeria';
import type { OrderForm, Product, PublicForm } from '../lib/types';
import { PageHeader } from '../components/PageHeader';
import { Modal } from '../components/Modal';
import OrderFormView from '../components/OrderFormView';
import { useAuth } from '../context/AuthContext';

const publicUrl = (slug: string) => `${window.location.origin}/order/${slug}`;

function Banner({ text, ok = false }: { text: string | null; ok?: boolean }) {
  if (!text) return null;
  return (
    <p role={ok ? 'status' : 'alert'} className={`mb-4 rounded-xl px-3.5 py-2.5 text-sm ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
      {text}
    </p>
  );
}

function Badge({ active }: { active: boolean }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${active ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-navy-500'}`}>
      {active ? 'Active' : 'Inactive'}
    </span>
  );
}

function toPublicForm(form: OrderForm, product: Product): PublicForm {
  const chosen = new Set((form.order_form_packages ?? []).map((x) => x.package_id));
  const packages = (product.product_packages ?? [])
    .filter((p) => p.is_active && (chosen.size === 0 || chosen.has(p.id)))
    .sort((a, b) => Number(a.price) - Number(b.price))
    .map((p) => ({ id: p.id, package_name: p.package_name, price: Number(p.price) }));
  return {
    slug: form.public_slug,
    form_name: form.form_name,
    description: form.description,
    product: { name: product.name, description: product.description, image_url: product.image_url },
    packages,
  };
}

export default function Products() {
  const { isAdmin, profile } = useAuth();
  const [tab, setTab] = useState<'products' | 'forms'>(isAdmin ? 'products' : 'forms');
  const [products, setProducts] = useState<Product[]>([]);
  const [forms, setForms] = useState<OrderForm[]>([]);
  const [loading, setLoading] = useState(true);
  const [productDlg, setProductDlg] = useState<Product | 'new' | null>(null);
  const [formDlg, setFormDlg] = useState<OrderForm | 'new' | null>(null);
  const [preview, setPreview] = useState<PublicForm | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [p, f] = await Promise.all([
      supabase.from('products').select('*, product_packages(*)').order('created_at', { ascending: false }),
      supabase.from('order_forms').select('*, products(name), order_form_packages(package_id)').order('created_at', { ascending: false }),
    ]);
    setProducts((p.data ?? []) as Product[]);
    setForms((f.data ?? []) as OrderForm[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saved = (msg: string) => {
    setProductDlg(null);
    setFormDlg(null);
    setToast(msg);
    void load();
    setTimeout(() => setToast(null), 3500);
  };

  const copyLink = async (slug: string) => {
    await navigator.clipboard.writeText(publicUrl(slug));
    setCopied(slug);
    setTimeout(() => setCopied(null), 2000);
  };

  const toggleForm = async (f: OrderForm) => {
    await supabase.from('order_forms').update({ is_active: !f.is_active }).eq('id', f.id);
    void load();
  };

  const previewForm = (f: OrderForm) => {
    const product = products.find((p) => p.id === f.product_id);
    if (product) setPreview(toPublicForm(f, product));
  };

  return (
    <>
      <PageHeader
        title={isAdmin ? 'Products & Order Forms' : 'Order Forms'}
        subtitle={isAdmin ? 'Set prices, then share a link for customers to order.' : 'Create and manage customer order forms.'}
        action={
          isAdmin && tab === 'products' ? (
            <button className="btn-primary" onClick={() => setProductDlg('new')}><Plus className="h-4 w-4" /> Add product</button>
          ) : (
            <button className="btn-primary" onClick={() => setFormDlg('new')} disabled={products.length === 0}><Plus className="h-4 w-4" /> Create form</button>
          )
        }
      />

      {isAdmin && (
        <div className="mb-5 inline-flex rounded-xl bg-gray-100 p-1 text-sm font-semibold">
          {(['products', 'forms'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-lg px-4 py-2 transition-colors ${tab === t ? 'bg-white text-navy-950 shadow-sm' : 'text-navy-500 hover:text-navy-900'}`}>
              {t === 'products' ? `Products (${products.length})` : `Order forms (${forms.length})`}
            </button>
          ))}
        </div>
      )}

      <Banner text={toast} ok />

      {loading && <div className="flex justify-center py-16 text-navy-500"><Loader2 className="h-6 w-6 animate-spin" /></div>}

      {isAdmin && !loading && tab === 'products' && (
        products.length === 0 ? (
          <div className="card p-10 text-center text-sm text-navy-500">No products yet. Add your first product and its packages.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((p) => {
              const pkgs = [...(p.product_packages ?? [])].sort((a, b) => Number(a.price) - Number(b.price));
              const formCount = forms.filter((f) => f.product_id === p.id).length;
              return (
                <div key={p.id} className="card flex flex-col overflow-hidden">
                  {p.image_url ? <img src={p.image_url} alt={p.name} className="h-40 w-full object-cover" /> : (
                    <div className="flex h-40 items-center justify-center bg-gray-50 text-navy-400"><ImageOff className="h-7 w-7" /></div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold text-navy-950">{p.name}</h3>
                      <Badge active={p.is_active} />
                    </div>
                    <ul className="mt-3 space-y-1.5 text-sm">
                      {pkgs.map((k) => (
                        <li key={k.id} className={`flex justify-between ${k.is_active ? '' : 'text-navy-400 line-through'}`}>
                          <span>{k.package_name}</span><span className="font-semibold">{formatNGN(k.price)}</span>
                        </li>
                      ))}
                      {pkgs.length === 0 && <li className="text-navy-400">No packages yet</li>}
                    </ul>
                    <div className="mt-auto flex items-center justify-between pt-4">
                      <button className="text-xs font-medium text-brand-600 hover:underline" onClick={() => setTab('forms')}>{formCount} order form{formCount === 1 ? '' : 's'}</button>
                      <button className="btn-secondary px-3 py-2" onClick={() => setProductDlg(p)}><Pencil className="h-4 w-4" /> Edit</button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {!loading && tab === 'forms' && (
        forms.length === 0 ? (
          <div className="card p-10 text-center text-sm text-navy-500">{products.length === 0 ? 'Ask an admin to add a product before creating an order form.' : 'No order forms yet. Create one to get a link you can share.'}</div>
        ) : (
          <div className="space-y-3">
            {forms.map((f) => (
              <div key={f.id} className="card flex flex-wrap items-center gap-4 p-4 sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-navy-950">{f.form_name}</h3><Badge active={f.is_active} />
                  </div>
                  <p className="mt-0.5 text-sm text-navy-500">{f.products?.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-navy-400"><Link2 className="h-3.5 w-3.5 shrink-0" />{publicUrl(f.public_slug)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button className="btn-secondary px-3 py-2" onClick={() => void copyLink(f.public_slug)}>
                    {copied === f.public_slug ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    {copied === f.public_slug ? 'Copied' : 'Copy link'}
                  </button>
                  <a className="btn-secondary px-3 py-2" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Order here: ${publicUrl(f.public_slug)}`)}`}>
                    <MessageCircle className="h-4 w-4" /> Share
                  </a>
                  <button className="btn-secondary px-3 py-2" onClick={() => previewForm(f)}><Eye className="h-4 w-4" /> Preview</button>
                  <button className="btn-secondary px-3 py-2" onClick={() => setFormDlg(f)}><Pencil className="h-4 w-4" /> Edit</button>
                  <button className="btn-secondary px-3 py-2" onClick={() => void toggleForm(f)}>{f.is_active ? 'Deactivate' : 'Activate'}</button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {isAdmin && productDlg && <ProductDialog product={productDlg === 'new' ? null : productDlg} onClose={() => setProductDlg(null)} onSaved={saved} />}
      {formDlg && (
        <FormDialog
          form={formDlg === 'new' ? null : formDlg}
          products={products}
          profileId={profile?.id}
          isAdmin={isAdmin}
          onClose={() => setFormDlg(null)}
          onSaved={saved}
          onPreview={setPreview}
        />
      )}
      {preview && (
        <Modal title="Preview (customers will see this)" onClose={() => setPreview(null)} wide>
          <div className="-mx-2 rounded-xl bg-gray-50 p-3 sm:p-4"><OrderFormView form={preview} preview /></div>
        </Modal>
      )}
    </>
  );
}

/* ---------------------------- Product dialog ---------------------------- */

interface PkgRow { id?: string; package_name: string; price: string; is_active: boolean }

function ProductDialog({ product, onClose, onSaved }: { product: Product | null; onClose: () => void; onSaved: (m: string) => void }) {
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [active, setActive] = useState(product?.is_active ?? true);
  const [imageUrl, setImageUrl] = useState(product?.image_url ?? null);
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<PkgRow[]>(
    (product?.product_packages ?? []).sort((a, b) => Number(a.price) - Number(b.price)).map((p) => ({ id: p.id, package_name: p.package_name, price: String(Number(p.price)), is_active: p.is_active })),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => (file ? URL.createObjectURL(file) : imageUrl), [file, imageUrl]);

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) return setError('Use a JPG, PNG or WebP image.');
    if (f.size > 5 * 1024 * 1024) return setError('Image must be smaller than 5 MB.');
    setError(null);
    setFile(f);
  };

  const updateRow = (i: number, patch: Partial<PkgRow>) => setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 1) return setError('Enter a product name.');
    const cleaned = rows.map((r) => ({ ...r, package_name: r.package_name.trim(), priceNum: Number(r.price.replace(/,/g, '')) }));
    if (cleaned.length === 0) return setError('Add at least one package with a price.');
    if (cleaned.some((r) => !r.package_name || !(r.priceNum > 0))) return setError('Every package needs a name and a price above ₦0.');

    setBusy(true);
    try {
      let image = imageUrl;
      if (file) {
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
        const path = `${crypto.randomUUID()}.${ext}`;
        const up = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type });
        if (up.error) throw up.error;
        image = supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
      }

      const fields = { name: name.trim(), description: description.trim() || null, image_url: image, is_active: active };
      let id = product?.id;
      if (id) {
        const { error: e1 } = await supabase.from('products').update(fields).eq('id', id);
        if (e1) throw e1;
      } else {
        const { data, error: e1 } = await supabase.from('products').insert(fields).select('id').single();
        if (e1) throw e1;
        id = data.id as string;
      }

      // Sync packages: delete removed, update existing, insert new
      const keepIds = cleaned.filter((r) => r.id).map((r) => r.id as string);
      const removed = (product?.product_packages ?? []).filter((p) => !keepIds.includes(p.id)).map((p) => p.id);
      if (removed.length) {
        const { error: e2 } = await supabase.from('product_packages').delete().in('id', removed);
        if (e2) throw e2;
      }
      for (const r of cleaned.filter((x) => x.id)) {
        const { error: e3 } = await supabase.from('product_packages').update({ package_name: r.package_name, price: r.priceNum, is_active: r.is_active }).eq('id', r.id as string);
        if (e3) throw e3;
      }
      const fresh = cleaned.filter((x) => !x.id).map((r) => ({ product_id: id, package_name: r.package_name, price: r.priceNum, is_active: r.is_active }));
      if (fresh.length) {
        const { error: e4 } = await supabase.from('product_packages').insert(fresh);
        if (e4) throw e4;
      }
      onSaved(product ? 'Product updated.' : 'Product created. Now create an order form for it.');
    } catch (err) {
      setError((err as { message?: string }).message ?? 'Could not save the product.');
      setBusy(false);
    }
  };

  return (
    <Modal title={product ? 'Edit product' : 'Add product'} onClose={onClose} wide>
      <form onSubmit={save}>
        <Banner text={error} />
        <div className="space-y-4">
          <div>
            <label className="label">Product image</label>
            <div className="flex items-center gap-4">
              {preview ? <img src={preview} alt="" className="h-20 w-20 rounded-xl object-cover" /> : <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-gray-50 text-navy-400"><ImageOff className="h-6 w-6" /></div>}
              <label className="btn-secondary cursor-pointer">
                <Upload className="h-4 w-4" /> {preview ? 'Replace image' : 'Upload image'}
                <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
              </label>
              {preview && <button type="button" className="text-sm text-navy-500 hover:text-red-600" onClick={() => { setFile(null); setImageUrl(null); }}>Remove</button>}
            </div>
          </div>
          <div><label htmlFor="pn" className="label">Name</label><input id="pn" required value={name} onChange={(e) => setName(e.target.value)} className="input" /></div>
          <div><label htmlFor="pd" className="label">Description</label><textarea id="pd" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="input" /></div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="label mb-0">Packages and prices (₦)</span>
              <button type="button" className="text-sm font-semibold text-brand-600 hover:underline" onClick={() => setRows((r) => [...r, { package_name: '', price: '', is_active: true }])}>+ Add package</button>
            </div>
            <div className="space-y-2">
              {rows.map((r, i) => (
                <div key={r.id ?? `new-${i}`} className="flex items-center gap-2">
                  <input aria-label="Package name" placeholder="e.g. 2 Bottles" value={r.package_name} onChange={(e) => updateRow(i, { package_name: e.target.value })} className="input" />
                  <input aria-label="Price in naira" placeholder="40000" inputMode="decimal" value={r.price} onChange={(e) => updateRow(i, { price: e.target.value })} className="input w-32 shrink-0" />
                  <label className="flex shrink-0 items-center gap-1.5 text-xs text-navy-500"><input type="checkbox" checked={r.is_active} onChange={(e) => updateRow(i, { is_active: e.target.checked })} />On</label>
                  <button type="button" className="rounded-lg p-2 text-navy-400 hover:bg-gray-100 hover:text-red-600" aria-label="Remove package" onClick={() => setRows((x) => x.filter((_, idx) => idx !== i))}><Trash2 className="h-4 w-4" /></button>
                </div>
              ))}
              {rows.length === 0 && <p className="rounded-xl bg-gray-50 px-3.5 py-3 text-sm text-navy-500">Add a package such as “1 Bottle” with its price.</p>}
            </div>
            <p className="mt-2 text-xs text-navy-500">Existing orders keep the price they were placed at, so editing prices here only affects new orders.</p>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Product is active (can be ordered)</label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save product</button>
        </div>
      </form>
    </Modal>
  );
}

/* ----------------------------- Form dialog ------------------------------ */

interface FormOwnerOption { id: string; full_name: string; email: string; role: string; is_active: boolean }

function FormDialog({ form, products, profileId, isAdmin, onClose, onSaved, onPreview }: {
  form: OrderForm | null; products: Product[]; profileId?: string; isAdmin: boolean; onClose: () => void; onSaved: (m: string) => void; onPreview: (f: PublicForm) => void;
}) {
  const activeProducts = products.filter((p) => p.is_active || p.id === form?.product_id);
  const [productId, setProductId] = useState(form?.product_id ?? activeProducts[0]?.id ?? '');
  const [name, setName] = useState(form?.form_name ?? '');
  const [slug, setSlug] = useState(form?.public_slug ?? '');
  const [slugTouched, setSlugTouched] = useState(!!form);
  const [description, setDescription] = useState(form?.description ?? '');
  const [active, setActive] = useState(form?.is_active ?? true);
  const [ownerId, setOwnerId] = useState(form?.created_by ?? profileId ?? '');
  const [owners, setOwners] = useState<FormOwnerOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    supabase.from('profiles').select('id, full_name, email, role, is_active').in('role', ['admin', 'staff']).order('full_name')
      .then(({ data, error: ownerError }) => {
        if (ownerError) {
          setError('Could not load form owners. Check your connection and try again.');
          return;
        }
        setOwners((data ?? []) as FormOwnerOption[]);
      });
  }, [isAdmin]);

  const product = products.find((p) => p.id === productId);
  const offerable = useMemo(() => (product?.product_packages ?? []).filter((p) => p.is_active).sort((a, b) => Number(a.price) - Number(b.price)), [product]);
  const initialChosen = useMemo(() => {
    const saved = (form?.order_form_packages ?? []).map((x) => x.package_id);
    return form && form.product_id === productId && saved.length ? new Set(saved) : new Set(offerable.map((p) => p.id));
  }, [form, productId, offerable]);
  const [chosen, setChosen] = useState<Set<string>>(initialChosen);
  useEffect(() => setChosen(initialChosen), [initialChosen]);

  const onName = (v: string) => {
    setName(v);
    if (!slugTouched) setSlug(slugify(v));
  };

  const toggle = (id: string) => setChosen((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const draft = (): OrderForm => ({
    id: form?.id ?? 'preview', product_id: productId, form_name: name || 'Untitled form', public_slug: slug,
    description: description || null, is_active: active, created_at: '',
    order_form_packages: chosen.size === offerable.length ? [] : [...chosen].map((package_id) => ({ package_id })),
  });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!productId) return setError('Choose a product.');
    if (name.trim().length < 1) return setError('Enter a form title.');
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length < 3) return setError('The link name needs 3 or more lowercase letters, numbers or hyphens.');
    if (chosen.size === 0) return setError('Select at least one package for this form.');
    if (isAdmin && !ownerId) return setError('Choose who owns this form.');
    if (!isAdmin && !profileId) return setError('Your account profile could not be loaded. Please reload and try again.');

    setBusy(true);
    const fields = {
      product_id: productId,
      form_name: name.trim(),
      public_slug: slug,
      description: description.trim() || null,
      is_active: active,
      created_by: isAdmin ? ownerId : null,
    };
    let id = form?.id;
    if (id) {
      const { error: e1 } = await supabase.from('order_forms').update(fields).eq('id', id);
      if (e1) return fail(e1);
    } else {
      const { data, error: e1 } = await supabase.from('order_forms').insert(fields).select('id').single();
      if (e1) return fail(e1);
      id = data.id as string;
    }
    // No rows means "offer every active package"; rows only when a subset is chosen.
    const { error: e2 } = await supabase.from('order_form_packages').delete().eq('form_id', id);
    if (e2) return fail(e2);
    if (chosen.size !== offerable.length) {
      const { error: e3 } = await supabase.from('order_form_packages').insert([...chosen].map((package_id) => ({ form_id: id, package_id })));
      if (e3) return fail(e3);
    }
    onSaved(form
      ? form.created_by !== fields.created_by
        ? 'Form owner updated. Existing orders were reassigned to the selected owner.'
        : 'Order form updated.'
      : 'Order form created. Copy the link to share it.');

    function fail(err: { code?: string; message?: string }) {
      setError(err.code === '23505' ? 'That link name is already used by another form. Choose a different one.' : err.message ?? 'Could not save the form.');
      setBusy(false);
    }
  };

  return (
    <Modal title={form ? 'Edit order form' : 'Create order form'} onClose={onClose} wide>
      <form onSubmit={save}>
        <Banner text={error} />
        <div className="space-y-4">
          <div>
            <label htmlFor="fp" className="label">Product</label>
            <select id="fp" value={productId} onChange={(e) => setProductId(e.target.value)} className="input">
              {activeProducts.map((p) => <option key={p.id} value={p.id}>{p.name}{p.is_active ? '' : ' (inactive)'}</option>)}
            </select>
          </div>
          {isAdmin && (
            <div>
              <label htmlFor="fo" className="label">Form owner</label>
              <select id="fo" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="input">
                <option value="">Select an owner</option>
                {owners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.full_name} · {owner.email} ({owner.role}{owner.is_active ? '' : ', inactive'})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-navy-500">Orders through this form are assigned to its owner.</p>
            </div>
          )}
          <div><label htmlFor="fn" className="label">Form title</label><input id="fn" required value={name} onChange={(e) => onName(e.target.value)} className="input" placeholder="e.g. Arjuna & Lasuna: Order Now" /></div>
          <div>
            <label htmlFor="fs" className="label">Link name</label>
            <div className="flex items-center rounded-xl border border-gray-200 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
              <span className="hidden shrink-0 pl-3.5 text-sm text-navy-400 sm:block">{window.location.host}/order/</span>
              <input id="fs" value={slug} onChange={(e) => { setSlugTouched(true); setSlug(slugify(e.target.value)); }} className="w-full rounded-xl bg-transparent px-3.5 py-2.5 text-sm outline-none sm:pl-0.5" />
            </div>
            {form && <p className="mt-1.5 text-xs text-amber-700">Changing this breaks links you have already shared.</p>}
          </div>
          <div><label htmlFor="fd" className="label">Description <span className="font-normal text-navy-400">(optional, falls back to the product description)</span></label><textarea id="fd" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="input" /></div>

          <fieldset>
            <legend className="label">Packages customers can choose</legend>
            <div className="space-y-2">
              {offerable.map((p) => (
                <label key={p.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <span className="flex items-center gap-2.5"><input type="checkbox" checked={chosen.has(p.id)} onChange={() => toggle(p.id)} />{p.package_name}</span>
                  <span className="font-semibold">{formatNGN(p.price)}</span>
                </label>
              ))}
              {offerable.length === 0 && <p className="rounded-xl bg-gray-50 px-3.5 py-3 text-sm text-navy-500">This product has no active packages. Add one under Products first.</p>}
            </div>
          </fieldset>

          <label className="flex items-center gap-2.5 text-sm font-medium"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Form is live (customers can submit orders)</label>
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn-secondary" disabled={!product} onClick={() => product && onPreview(toPublicForm(draft(), product))}><Eye className="h-4 w-4" /> Preview</button>
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}Save form</button>
        </div>
      </form>
    </Modal>
  );
}
