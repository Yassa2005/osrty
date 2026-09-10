import React, { useEffect, useMemo, useState } from 'react';
import api from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const FALLBACK_CATEGORIES = [
  ['BOOKS', 'كتب'], ['SOURCES', 'مصادر'], ['VIDEOS', 'فيديوهات'], ['DISCUSSIONS', 'مناقشات'],
  ['MEETING_IDEAS', 'أفكار اجتماعات'], ['CHURCH_NEWS', 'أخبار الكنيسة'], ['LESSONS', 'دروس'],
  ['ACTIVITIES', 'أنشطة'], ['SERVICE_RESOURCES', 'موارد خدمة'], ['DOCUMENTS', 'مستندات'], ['MEDIA', 'وسائط'], ['OTHER', 'أخرى'],
];

export default function Library() {
  const { user } = useAuth();
  const isSecretary = user.role === 'FAMILY_SECRETARY';
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', content: '', category: 'LESSONS', url: '', visibility: 'PUBLIC' });

  async function load() {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category) params.set('category', category);
      const res = await api.get(`/library?${params.toString()}`);
      setItems(res.data.items || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    api.get('/library/categories').then((res) => setCategories(res.data.categories || FALLBACK_CATEGORIES)).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [q, category]);

  async function addItem(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.post('/library', form);
      setForm({ title: '', description: '', content: '', category: 'LESSONS', url: '', visibility: 'PUBLIC' });
      setNotice(form.visibility === 'PUBLIC' ? 'تم نشر المحتوى في المكتبة العامة لجميع الأسر.' : 'تم حفظ المحتوى داخل مكتبة أسرتك فقط.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const categoryLabel = useMemo(() => Object.fromEntries(categories), [categories]);

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-bold text-deepblue">المكتبة</h1>
        <p className="text-sm text-ink/60 mt-1">مساحة مشتركة لموارد الخدمة، مع محتوى عام لجميع الأسر ومحتوى خاص بأسرتك.</p>
      </div>

      {(error || notice) && (
        <div className={`osrty-card ${error ? 'border-burgundy/30 text-burgundy' : 'border-gold/40 bg-gold/5'}`}>
          {error || notice}
        </div>
      )}

      {isSecretary && (
        <form onSubmit={addItem} className="osrty-card grid sm:grid-cols-2 gap-3">
          <h2 className="font-display font-semibold text-deepblue sm:col-span-2">إضافة محتوى</h2>
          <input className="osrty-input" required placeholder="عنوان المحتوى" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <select className="osrty-input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <textarea className="osrty-input sm:col-span-2" rows={2} placeholder="وصف مختصر" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <textarea className="osrty-input sm:col-span-2" rows={4} placeholder="المحتوى أو الملاحظات" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
          <input className="osrty-input" placeholder="رابط خارجي (اختياري)" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          <select className="osrty-input" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })}>
            <option value="PUBLIC">عام — سيظهر لكل الأسر</option>
            <option value="FAMILY_ONLY">خاص — لأسرتي فقط</option>
          </select>
          <button className="osrty-btn-primary sm:col-span-2" disabled={busy}>{busy ? '...جاري الحفظ' : 'نشر في المكتبة'}</button>
        </form>
      )}

      <div className="osrty-card grid sm:grid-cols-[1fr_220px] gap-3">
        <input className="osrty-input" placeholder="ابحث في المكتبة..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="osrty-input" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">كل التصنيفات</option>
          {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {items.map((item) => (
          <article key={item._id} className="osrty-card transition-transform duration-200 hover:-translate-y-1">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-xs px-2 py-1 rounded-full bg-deepblue/10 text-deepblue">{categoryLabel[item.category] || item.category}</span>
              <span className={`text-xs px-2 py-1 rounded-full ${item.visibility === 'PUBLIC' ? 'bg-gold/15 text-deepblue' : 'bg-burgundy/10 text-burgundy'}`}>
                {item.visibility === 'PUBLIC' ? 'عام' : 'خاص بأسرة'}
              </span>
            </div>
            <h2 className="font-display font-semibold text-lg text-deepblue">{item.title}</h2>
            {item.description && <p className="text-sm text-ink/70 mt-1">{item.description}</p>}
            {item.content && <p className="text-sm mt-3 whitespace-pre-wrap">{item.content}</p>}
            <div className="mt-4 pt-3 border-t border-black/5 text-xs text-ink/50 space-y-1">
              <p>أضافه: {item.createdBy?.fullName || '—'}</p>
              {item.family?.name && <p>الأسرة: {item.family.name}</p>}
              <p>{new Date(item.createdAt).toLocaleDateString('ar-EG')}</p>
            </div>
            {item.url && <a href={item.url} target="_blank" rel="noreferrer" className="inline-block mt-3 text-sm text-deepblue underline underline-offset-4">فتح الرابط</a>}
          </article>
        ))}
        {items.length === 0 && <div className="osrty-card text-sm text-ink/50 md:col-span-2">لا يوجد محتوى مطابق حاليًا.</div>}
      </div>
    </div>
  );
}
