"use client";

import { useEffect, useState } from "react";
import { addDoc, collection, getDocs, query, where } from "firebase/firestore";
import { MessageCircle, Plus, ShoppingBag } from "lucide-react";
import { PageFrame } from "@/components/page-frame";
import { RoleGuard } from "@/components/role-guard";
import { SectionHeading } from "@/components/section-heading";
import { Notice } from "@/components/notice";
import { db } from "@/lib/firebase";
import { useAuth } from "@/lib/auth-context";
import { demoProducts } from "@/lib/demo-data";
import type { Product } from "@/lib/types";

export default function ShopsPage() {
  const { user, profile } = useAuth();
  const [products, setProducts] = useState<Product[]>(demoProducts);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [description, setDescription] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    getDocs(query(collection(db, "products"), where("sellerId", "==", user.uid)))
      .then((snapshot) => {
        const ownProducts = snapshot.docs.map((item) => ({ id: item.id, ...item.data() }) as Product);
        if (ownProducts.length) setProducts((current) => [...ownProducts, ...current]);
      })
      .catch(() => setError("Could not load your listings right now."));
  }, [user]);

  async function addListing(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const newProduct: Omit<Product, "id"> = {
        sellerId: user.uid,
        sellerName: profile.name,
        title: title.trim(),
        price: Number(price),
        phone: phone.trim(),
        description: description.trim(),
        emoji: "🛍️",
      };
      const result = await addDoc(collection(db, "products"), newProduct);
      setProducts((current) => [{ ...newProduct, id: result.id }, ...current]);
      setTitle(""); setPrice(""); setDescription("");
      setShowForm(false);
      setNotice("Your product is listed for free.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post your listing.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <PageFrame wide>
      <RoleGuard role="nust_student">
        <SectionHeading
          title="Student shops"
          description="Find a good deal or share what you’re selling."
          action={<button onClick={() => setShowForm((value) => !value)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-nust text-white" aria-label="Post a product"><Plus size={20} /></button>}
        />
        {notice && <div className="mb-4"><Notice tone="success">{notice}</Notice></div>}
        {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
        {showForm && (
          <form onSubmit={addListing} className="mb-5 rounded-2xl bg-white p-4 shadow-card">
            <h2 className="font-extrabold">Post your product — free</h2>
            <div className="mt-3 space-y-3">
              <Field label="What are you selling?" value={title} setValue={setTitle} placeholder="e.g. Second-hand textbook" required maxLength={70} />
              <Field label="Price (USD)" value={price} setValue={setPrice} placeholder="10" type="number" step="0.01" min="0.01" required />
              <Field label="WhatsApp number" value={phone} setValue={setPhone} placeholder="+263 77 123 4567" type="tel" required />
              <label className="block text-sm font-bold">Description
                <textarea value={description} onChange={(event) => setDescription(event.target.value)} required maxLength={300} rows={3} className="mt-1.5 w-full rounded-xl border border-slate-200 p-3 text-sm font-normal outline-none focus:border-nust" />
              </label>
            </div>
            <button disabled={saving} className="mt-4 min-h-11 w-full rounded-xl bg-nust text-sm font-bold text-white disabled:opacity-50">{saving ? "Posting…" : "Post product"}</button>
          </form>
        )}
        <div className="mb-4 flex items-center gap-2 rounded-xl bg-green-50 p-3 text-xs font-semibold text-green-800"><ShoppingBag size={17} /> Student listings are free. Contact sellers on WhatsApp to buy.</div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {products.map((product) => (
            <article key={product.id} className="overflow-hidden rounded-2xl bg-white shadow-card">
              <div className="grid aspect-[1.25] place-items-center bg-gradient-to-br from-blue-50 to-yellow-50 text-5xl">{product.emoji}</div>
              <div className="p-3">
                <p className="text-xs text-slate-400">{product.sellerName}</p>
                <h2 className="mt-1 min-h-10 text-sm font-extrabold leading-5">{product.title}</h2>
                <p className="mt-1 text-lg font-black text-money">${product.price.toFixed(2)}</p>
                <p className="mt-1 line-clamp-2 min-h-9 text-xs leading-4 text-slate-500">{product.description}</p>
                <a href={`https://wa.me/${product.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${product.sellerName}, I'm interested in ${product.title}.`)}`} target="_blank" rel="noreferrer" className="mt-3 flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] text-xs font-bold text-white"><MessageCircle size={15} />WhatsApp</a>
              </div>
            </article>
          ))}
        </div>
      </RoleGuard>
    </PageFrame>
  );
}

function Field({
  label, value, setValue, ...props
}: {
  label: string;
  value: string;
  setValue: (value: string) => void;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange">) {
  return <label className="block text-sm font-bold">{label}<input {...props} value={value} onChange={(event) => setValue(event.target.value)} className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-normal outline-none focus:border-nust" /></label>;
}
