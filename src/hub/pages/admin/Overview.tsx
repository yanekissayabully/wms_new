import { useEffect, useState } from 'react';
import { useHub, useWorld } from '../../api/hub';
import type { HubEvent } from '../../api/types';
import { AdminSection, DateTimeField, FormGrid, NumberField, TextField, useAdmin } from '../../ui/admin';
import { fmtInt } from '../../ui/kit';

export default function Overview() {
  const w = useWorld();
  const { state } = useHub();
  const { admin, busy, save, run } = useAdmin();
  const [ev, setEv] = useState<HubEvent>(w.event);
  useEffect(() => setEv(w.event), [w.event]);
  const [amount, setAmount] = useState(1000);
  const [reason, setReason] = useState('Тестовое начисление');
  const [qrCode, setQrCode] = useState('WMS-ALMATY-01');
  const [qrTitle, setQrTitle] = useState('Арена Балуан Шолак · Матч дня');
  const [qrReward, setQrReward] = useState(500);
  const cleanQr = qrCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'WMS-ALMATY-01';
  const qrUrl = `${window.location.origin}/hub/checkin?code=${encodeURIComponent(cleanQr)}`;
  const qrImg = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=12&data=${encodeURIComponent(qrUrl)}`;

  const stats = [
    ['Команд', w.teams.length], ['Игроков', w.players.length], ['Матчей', w.matches.length],
    ['Сыграно', w.matches.filter((m) => m.status === 'final').length], ['Товаров', w.store.length], ['Строк статистики', w.stats.length],
  ] as const;

  return (
    <>
      <div className="grid g3">
        {stats.map(([k, v]) => (
          <div key={k} className="card tile"><span className="label">{k}</span><span className="tile__v">{fmtInt(v)}</span></div>
        ))}
      </div>

      <AdminSection title="Ивент" hint="Название, площадка и панорама для раздела «Об игре».">
        <FormGrid>
          <TextField label="Название" value={ev.name} onChange={(name) => setEv({ ...ev, name })} />
          <TextField label="Сезон" value={ev.season} onChange={(season) => setEv({ ...ev, season })} />
          <TextField label="Площадка" value={ev.venue.name} onChange={(name) => setEv({ ...ev, venue: { ...ev.venue, name } })} />
          <TextField label="Город" value={ev.venue.city} onChange={(city) => setEv({ ...ev, venue: { ...ev.venue, city } })} />
          <TextField label="Адрес" wide value={ev.venue.address} onChange={(address) => setEv({ ...ev, venue: { ...ev.venue, address } })} />
          <DateTimeField label="Начало" value={ev.startsAt} onChange={(startsAt) => setEv({ ...ev, startsAt })} />
          <DateTimeField label="Окончание" value={ev.endsAt} onChange={(endsAt) => setEv({ ...ev, endsAt })} />
          <NumberField label="Выходят из группы" value={ev.format.advancePerGroup} min={1} max={4}
            onChange={(advancePerGroup) => setEv({ ...ev, format: { ...ev.format, advancePerGroup } })} />
          <TextField label="Группы (через запятую)" value={ev.format.groups.join(', ')}
            onChange={(v) => setEv({ ...ev, format: { ...ev.format, groups: v.split(',').map((x) => x.trim()).filter(Boolean) } })} />
          <TextField label="Панорама 360°" wide value={ev.panoramaUrl} placeholder="https://… тур или /img/venue/pano.jpg"
            onChange={(v) => setEv({ ...ev, panoramaUrl: v.trim() || undefined })}
            hint="Ссылка на готовый 360-тур (встроится как есть) или на equirectangular-картинку 2:1 (откроется в нашем вьюере)." />
        </FormGrid>
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
          <button className="btn btn--primary" disabled={busy} onClick={() => save('event', ev, 'Ивент сохранён')}>Сохранить ивент</button>
        </div>
      </AdminSection>

      <AdminSection title="QR-чек-ин на арене (Балуан Шолак)" hint="Создайте код для экрана арены или входа — зритель сканирует QR и получает WMC + бейдж «Был на арене».">
        <div className="grid g-main" style={{ alignItems: 'start' }}>
          <div className="stack" style={{ gap: 14 }}>
            <FormGrid>
              <TextField label="Код (латиница/цифры)" value={qrCode} onChange={(v) => setQrCode(v.toUpperCase())} />
              <NumberField label="Награда (WMC)" value={qrReward} step={50} min={50} onChange={setQrReward} />
              <TextField label="Название события" wide value={qrTitle} onChange={setQrTitle} />
            </FormGrid>
            <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
              <button
                className="btn btn--primary"
                disabled={busy || !admin.createCheckinCode}
                onClick={() => run(() => admin.createCheckinCode!(cleanQr, qrTitle, qrReward), `QR-код ${cleanQr} сохранён`)}
              >
                Сохранить код в базу
              </button>
              <a className="btn btn--ghost" href={qrImg} download={`wms-qr-${cleanQr}.png`} target="_blank" rel="noopener noreferrer">
                Открыть QR для экрана
              </a>
            </div>
            <span className="dim mono" style={{ fontSize: 12, wordBreak: 'break-all' }}>{qrUrl}</span>
          </div>
          <div className="card" style={{ display: 'grid', justifyItems: 'center', gap: 10, padding: 16 }}>
            <img src={qrImg} alt={`QR ${cleanQr}`} width={200} height={200} style={{ borderRadius: 4, background: '#fff', padding: 6 }} />
            <b className="mono" style={{ letterSpacing: '0.08em' }}>{cleanQr}</b>
          </div>
        </div>
      </AdminSection>

      <AdminSection title="Монеты на моём аккаунте" hint="Для проверки магазина и наград. В боевом режиме — корректировка с обязательной причиной.">
        <FormGrid>
          <NumberField label="Сумма (можно со знаком минус)" value={amount} step={100} onChange={setAmount} />
          <TextField label="Причина" value={reason} onChange={setReason} />
        </FormGrid>
        <div className="row" style={{ justifyContent: 'space-between', marginTop: 16, flexWrap: 'wrap', gap: 10 }}>
          <span className="mute">Сейчас: <b className="mono">{fmtInt(state.user?.coins ?? 0)} WMC</b></span>
          <button className="btn btn--primary" disabled={busy || !amount} onClick={() => run(() => admin.grantCoins(amount, reason), 'Баланс обновлён')}>Применить</button>
        </div>
      </AdminSection>
    </>
  );
}
