'use client';

import { FormEvent, useEffect, useState } from 'react';
import { X, CheckCircle2 } from 'lucide-react';
import {
  PROJECT,
  TOTAL_FLOORS,
  UNIT_CATALOG,
  floorStatus,
} from '@/data/project';
import type { UnitKey } from '@/data/interiors';

export default function BookingModal({
  initialFloor,
  initialUnitKey,
  onClose,
}: {
  initialFloor: number | null;
  initialUnitKey?: UnitKey;
  onClose: () => void;
}) {
  const [floor, setFloor] = useState(initialFloor ?? 27);
  const [unitKey, setUnitKey] = useState<UnitKey>(initialUnitKey ?? '4bhk-std');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [date, setDate] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const status = floorStatus(floor);
  const unitInfo = UNIT_CATALOG.find((u) => u.key === unitKey) ?? UNIT_CATALOG[0];
  const today = new Date().toISOString().slice(0, 10);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setDone(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090c11]/75 p-4 backdrop-blur-xl"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Book a viewing"
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in hud-glass w-full max-w-md rounded-3xl p-6 md:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.22em] text-[#f0cf8e]">
              {PROJECT.developers}
            </p>
            <h2 className="serif mt-1 text-3xl font-medium tracking-wide text-white">
              Book a Private Viewing
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close booking dialog"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/5 text-white/80 transition hover:bg-white hover:text-[#11151d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {done ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-[#7ee0a8]" />
            <h3 className="mt-3 text-lg font-medium text-white">
              Request received
            </h3>
            <p className="mt-2 text-sm text-white/65">
              Thank you{name ? `, ${name}` : ''}. Our private advisory team will confirm your
              visit for <strong className="text-white">Floor {floor} · {unitInfo.label}</strong>
              {date ? ` on ${date}` : ''}.
            </p>
            <p className="mt-4 text-[11px] uppercase tracking-[0.18em] text-white/45">
              {PROJECT.phone} · {PROJECT.location}
            </p>
            <button
              onClick={onClose}
              className="hud-pill-white mt-6 w-full cursor-pointer rounded-full py-3 text-xs font-semibold uppercase tracking-[0.16em]"
            >
              Return to experience
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="grid gap-3.5 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[11px] uppercase tracking-[0.14em] text-white/65">
                Floor
                <select
                  className="field"
                  value={floor}
                  onChange={(e) => setFloor(Number(e.target.value))}
                >
                  {Array.from({ length: TOTAL_FLOORS }, (_, i) => TOTAL_FLOORS - i).map((f) => (
                    <option key={f} value={f}>
                      Floor {f} ({floorStatus(f)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-[11px] uppercase tracking-[0.14em] text-white/65">
                Residence
                <select
                  className="field"
                  value={unitKey}
                  onChange={(e) => setUnitKey(e.target.value as UnitKey)}
                >
                  {UNIT_CATALOG.map((u) => (
                    <option key={u.key} value={u.key}>
                      {u.shortLabel} ({u.rera})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs">
              <span className="text-white/70">
                {unitInfo.label} · {unitInfo.rera}
              </span>
              <span className="flex items-center gap-1.5 font-medium text-white">
                <span
                  className={`h-2 w-2 rounded-full ${
                    status === 'Available'
                      ? 'bg-[#7ee0a8]'
                      : status === 'Reserved'
                        ? 'bg-[#f3c669]'
                        : 'bg-[#e37d72]'
                  }`}
                />
                {status}
              </span>
            </div>

            <label className="text-[11px] uppercase tracking-[0.14em] text-white/65">
              Full name
              <input
                className="field"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
              />
            </label>

            <label className="text-[11px] uppercase tracking-[0.14em] text-white/65">
              Phone number
              <input
                className="field"
                required
                type="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXX XXXXX"
              />
            </label>

            <label className="text-[11px] uppercase tracking-[0.14em] text-white/65">
              Preferred visit date
              <input
                className="field"
                required
                type="date"
                min={today}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>

            <button
              type="submit"
              className="hud-pill-white mt-2 w-full cursor-pointer rounded-full py-3 text-xs font-semibold uppercase tracking-[0.18em]"
            >
              Request Private Visit
            </button>

            <p className="text-center text-[10px] tracking-[0.14em] text-white/40">
              {PROJECT.phone} · {PROJECT.website}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
