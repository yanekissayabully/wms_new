// Admin form kit: small controlled fields + an edit modal + a list table.
// Every admin tab is built from these so the panel stays consistent.
import { useRef, useState, type ReactNode } from 'react';
import { useHub } from '../api/hub';
import type { AdminCol } from '../api/adapter';
import { I } from './icons';
import { Modal, toast, useAction } from './kit';

/* ---------------- data access ---------------- */
export function useAdmin() {
  const { api } = useHub();
  const { busy, run } = useAction();
  const admin = api!.admin!;
  return {
    admin,
    busy,
    /** Save a document; resolves true on success (errors are toasted). */
    save: async (col: AdminCol, doc: object, okText = 'Сохранено') => !!(await run(async () => { await admin.save(col, doc); return true; }, okText)),
    remove: async (col: AdminCol, id: string, what: string) => {
      if (!window.confirm(`Удалить «${what}»? Это нельзя отменить.`)) return false;
      return !!(await run(async () => { await admin.remove(col, id); return true; }, 'Удалено'));
    },
    run,
  };
}

/** Lowercase latin id from any title: "Чёрные Волки" -> "chernye-volki". */
export function slugify(s: string) {
  const map: Record<string, string> = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
  return s.toLowerCase().split('').map((c) => map[c] ?? c).join('').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `id-${Date.now()}`;
}

/* ---------------- layout ---------------- */
export function FormGrid({ children, cols = 2 }: { children: ReactNode; cols?: 1 | 2 | 3 }) {
  return <div className={`grid ${cols === 1 ? '' : cols === 2 ? 'g2' : 'g3'}`} style={{ gap: 14 }}>{children}</div>;
}

function Wrap({ label, hint, children, wide }: { label: string; hint?: string; children: ReactNode; wide?: boolean }) {
  return (
    <label className="field" style={wide ? { gridColumn: '1 / -1' } : undefined}>
      <span>{label}</span>
      {children}
      {hint && <small className="dim" style={{ fontSize: 12 }}>{hint}</small>}
    </label>
  );
}

/* ---------------- fields ---------------- */
export function TextField({ label, value, onChange, hint, wide, placeholder }: {
  label: string; value: string | undefined; onChange: (v: string) => void; hint?: string; wide?: boolean; placeholder?: string;
}) {
  return <Wrap label={label} hint={hint} wide={wide}><input className="input" value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} /></Wrap>;
}

export function TextArea({ label, value, onChange, hint, max }: { label: string; value: string | undefined; onChange: (v: string) => void; hint?: string; max?: number }) {
  return (
    <Wrap label={label} hint={hint ?? (max ? `${(value ?? '').length}/${max}` : undefined)} wide>
      <textarea className="input" value={value ?? ''} maxLength={max} onChange={(e) => onChange(e.target.value)} />
    </Wrap>
  );
}

export function NumberField({ label, value, onChange, step = 1, min, max, hint }: {
  label: string; value: number | undefined; onChange: (v: number) => void; step?: number; min?: number; max?: number; hint?: string;
}) {
  return (
    <Wrap label={label} hint={hint}>
      <input className="input mono" type="number" step={step} min={min} max={max} value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.value === '' ? 0 : Number(e.target.value))} />
    </Wrap>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options, hint }: {
  label: string; value: T | undefined | null; onChange: (v: T) => void; options: { id: T; label: string }[]; hint?: string;
}) {
  return (
    <Wrap label={label} hint={hint}>
      <select className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value as T)}>
        {value == null && <option value="">—</option>}
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </Wrap>
  );
}

const toLocal = (iso?: string) => {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export function DateTimeField({ label, value, onChange, hint }: { label: string; value: string | undefined; onChange: (iso: string) => void; hint?: string }) {
  return (
    <Wrap label={label} hint={hint}>
      <input className="input mono" type="datetime-local" value={toLocal(value)} onChange={(e) => e.target.value && onChange(new Date(e.target.value).toISOString())} />
    </Wrap>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string | undefined; onChange: (v: string) => void }) {
  return (
    <Wrap label={label}>
      <span className="row" style={{ gap: 8 }}>
        <input type="color" value={value ?? '#ffffff'} onChange={(e) => onChange(e.target.value)} style={{ width: 46, height: 46, border: 0, background: 'none', padding: 0 }} />
        <input className="input mono" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
      </span>
    </Wrap>
  );
}

export function CheckField({ label, value, onChange, hint }: { label: string; value: boolean | undefined; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="row" style={{ gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
      <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} style={{ marginTop: 4, accentColor: 'var(--accent)' }} />
      <span><b style={{ fontWeight: 600 }}>{label}</b>{hint && <small className="dim" style={{ display: 'block', fontSize: 12 }}>{hint}</small>}</span>
    </label>
  );
}

/** Image: paste a URL or upload a file (resized client-side; PNG kept for transparency). */
export function ImageField({ label, value, onChange, aspect = '1 / 1', maxSide = 800, hint }: {
  label: string; value: string | undefined; onChange: (v: string | undefined) => void; aspect?: string; maxSide?: number; hint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const upload = (file: File) => {
    if (!file.type.startsWith('image/')) { toast.err('Нужна картинка'); return; }
    if (file.size > 12 * 1024 * 1024) { toast.err('Файл больше 12 МБ'); return; }
    setBusy(true);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxSide / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      const png = file.type === 'image/png';
      onChange(c.toDataURL(png ? 'image/png' : 'image/jpeg', 0.86));
      URL.revokeObjectURL(img.src);
      setBusy(false);
    };
    img.onerror = () => { setBusy(false); toast.err('Не удалось прочитать картинку'); };
    img.src = URL.createObjectURL(file);
  };
  return (
    <div className="field" style={{ gridColumn: '1 / -1' }}>
      <span>{label}</span>
      <div className="row" style={{ gap: 12, alignItems: 'stretch' }}>
        <div style={{ width: 96, aspectRatio: aspect, flex: 'none', borderRadius: 10, overflow: 'hidden', background: 'var(--bg)', border: '1px dashed var(--line2)', display: 'grid', placeItems: 'center' }}>
          {value ? <img src={value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <I.camera width={22} className="dim" />}
        </div>
        <div style={{ flex: 1, display: 'grid', gap: 8, alignContent: 'center', minWidth: 0 }}>
          <input className="input" placeholder="https://… ссылка на картинку" value={value?.startsWith('data:') ? '' : value ?? ''} onChange={(e) => onChange(e.target.value || undefined)} />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn--ghost btn--sm" disabled={busy} onClick={() => input.current?.click()}><I.camera width={14} />{busy ? 'Обработка…' : 'Загрузить файл'}</button>
            {value && <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange(undefined)}>Убрать</button>}
          </div>
          {hint && <small className="dim" style={{ fontSize: 12 }}>{hint}</small>}
        </div>
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ''; }} />
    </div>
  );
}

/* ---------------- edit modal ---------------- */
export function EditModal({ open, title, onClose, onSave, busy, children, onDelete, wide }: {
  open: boolean; title: string; onClose: () => void; onSave: () => void; busy?: boolean; children: ReactNode; onDelete?: () => void; wide?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} width={wide ? 860 : 640}>
      <form onSubmit={(e) => { e.preventDefault(); onSave(); }} style={{ display: 'grid', gap: 18 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 className="h2">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть"><I.x /></button>
        </div>
        {children}
        <div className="row" style={{ justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          {onDelete ? <button type="button" className="btn btn--ghost" style={{ color: 'var(--bad)' }} onClick={onDelete}>Удалить</button> : <span />}
          <span className="row" style={{ gap: 10 }}>
            <button type="button" className="btn btn--ghost" onClick={onClose}>Отмена</button>
            <button type="submit" className="btn btn--primary" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить'}</button>
          </span>
        </div>
      </form>
    </Modal>
  );
}

/* ---------------- list ---------------- */
export interface Column<T> { label: string; render: (row: T) => ReactNode; align?: 'r' | 'c'; hideSm?: boolean }

export function AdminList<T>({ rows, columns, rowKey, onEdit, empty = 'Пока пусто' }: {
  rows: T[]; columns: Column<T>[]; rowKey: (row: T) => string; onEdit?: (row: T) => void; empty?: string;
}) {
  if (!rows.length) return <p className="mute" style={{ padding: '18px 0' }}>{empty}</p>;
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr>{columns.map((c) => <th key={c.label} className={c.align}>{c.label}</th>)}{onEdit && <th />}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={rowKey(r)} style={onEdit ? { cursor: 'pointer' } : undefined} onClick={() => onEdit?.(r)}>
              {columns.map((c) => <td key={c.label} className={c.align}>{c.render(r)}</td>)}
              {onEdit && <td className="r"><I.edit width={16} className="dim" /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Section card with a title and an optional action on the right. */
export function AdminSection({ title, action, children, hint }: { title: string; action?: ReactNode; children: ReactNode; hint?: string }) {
  return (
    <section className="card">
      <div className="card__head" style={{ flexWrap: 'wrap' }}>
        <div><h2 className="h3">{title}</h2>{hint && <p className="dim" style={{ fontSize: 13, marginTop: 4 }}>{hint}</p>}</div>
        {action}
      </div>
      {children}
    </section>
  );
}
