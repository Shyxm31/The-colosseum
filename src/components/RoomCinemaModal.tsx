'use client';
import { useEffect, useState } from 'react';
import { Room } from '@/data/units';

export function Clip({ file, className = '' }: { file?: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (!file || failed) return (
    <div className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-800 to-slate-950 p-6 text-center ${className}`}>
      <p className="text-lg">{file ? 'This clip isn’t available yet' : 'No clip for this room yet'}</p>
      {file && <p className="text-sm text-white/60">Add {file} to public/assets/</p>}
    </div>);
  return <video src={`/assets/${file}`} className={`object-cover ${className}`} autoPlay muted loop playsInline preload="metadata" onError={() => setFailed(true)} />;
}

export default function RoomCinemaModal({ room, title, onClose }: { room: Room; title: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
    <div role="dialog" aria-modal="true" aria-label={room.name} className="glass w-full max-w-3xl overflow-hidden" onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between p-4">
        <h2 className="serif text-2xl">{room.name}, {title}</h2>
        <button className="pill" onClick={onClose}>Close</button>
      </div>
      <Clip key={room.video ?? room.id} file={room.video} className="aspect-video w-full" />
    </div>
  </div>);
}
