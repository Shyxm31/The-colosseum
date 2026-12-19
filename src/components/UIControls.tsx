// /*'use client';
// import { COLORS, FLOORS, UNITS, inr, CamMode, Filter, Light, Room, Unit } from '@/data/units';
// import FloorPlanSVG from './FloorPlanSVG';

// interface Props {
//   floor: number | null; unit: Unit | null; filter: Filter; light: Light; mode: CamMode; paused: boolean; cinema: boolean;
//   setFloor: (f: number | null) => void; selectUnit: (id: string | null) => void; setFilter: (f: Filter) => void;
//   setLight: (l: Light) => void; setMode: (m: CamMode) => void; setPaused: (p: boolean) => void; setCinema: (c: boolean) => void;
//   onRoom: (r: Room) => void; onBook: () => void;
// }
// const pill = (on: boolean) => `pill ${on ? 'pill-on' : ''}`;

// export default function UIControls(p: Props) {
//   const list = UNITS.filter(u => u.floor === (p.floor ?? 1) && (p.filter === 'All' || u.type === p.filter));
//   return (<>
//     <header className="pointer-events-none absolute left-4 top-3 z-10 drop-shadow-lg">
//       <h1 className="serif text-3xl md:text-4xl">Aurelia Residences</h1>
//     </header>

//     <aside className="glass absolute bottom-32 left-3 z-10 max-h-[35vh] w-64 overflow-y-auto p-3 md:bottom-auto md:top-20 md:max-h-[70vh]">
//       <div className="flex flex-wrap gap-1">{(['All', '1 BHK', '2 BHK', '3 BHK'] as Filter[]).map(f =>
//         <button key={f} className={pill(p.filter === f)} onClick={() => p.setFilter(f)}>{f}</button>)}</div>
//       <div className="my-3 flex flex-wrap gap-1">
//         <button className={pill(p.floor === null)} onClick={() => p.setFloor(null)}>Overview</button>
//         {FLOORS.map(f => <button key={f} aria-label={`Floor ${f}`} className={pill(p.floor === f)} onClick={() => p.setFloor(f)}>{f}</button>)}
//       </div>
//       <p className="mb-1 text-sm text-white/60">Floor {p.floor ?? 1}</p>
//       {list.map(u => (<button key={u.id} onClick={() => p.selectUnit(u.id)} className="mb-1 block w-full rounded-lg border-l-4 bg-white/5 p-2 text-left text-sm hover:bg-white/15" style={{ borderColor: COLORS[u.type] }}>
//         <span className="flex justify-between"><b>{u.id}, {u.type}</b><span>{inr(u.price)}</span></span>
//         <span className="text-white/60">{u.sqft} sq. ft., {u.status}</span>
//       </button>))}
//     </aside>

//     {p.unit && (<section className="glass absolute inset-y-3 right-3 z-20 w-[min(22rem,calc(100%-1.5rem))] overflow-y-auto p-4">
//       <button className="pill float-right" onClick={() => p.selectUnit(null)}>Close</button>
//       <h2 className="serif text-3xl">Unit {p.unit.id}</h2>
//       <p>{p.unit.type} {p.unit.name}</p>
//       <p className="serif my-2 text-4xl text-amber-200">{inr(p.unit.price)}</p>
//       <p className="mb-3 text-sm text-white/70">{p.unit.sqft} sq. ft., {p.unit.facing} facing, {p.unit.status}</p>
//       <FloorPlanSVG unit={p.unit} onRoom={p.onRoom} />
//       <p className="my-2 text-sm text-white/60">Select a room to view it. A white dot marks rooms with a clip.</p>
//       <ul className="mb-3 text-sm">{p.unit.rooms.map(r => <li key={r.id}><button className="underline-offset-2 hover:underline" onClick={() => p.onRoom(r)}>{r.name}</button></li>)}</ul>
//       <button className="pill pill-on w-full" onClick={p.onBook}>Book a site visit</button>
//     </section>)}

//     <nav className="glass absolute bottom-3 left-1/2 z-10 flex w-max max-w-[calc(100%-1rem)] -translate-x-1/2 flex-wrap justify-center gap-1 p-2">
//       {(['day', 'golden', 'night'] as Light[]).map(l => <button key={l} className={pill(p.light === l)} onClick={() => p.setLight(l)}>{l === 'day' ? 'Day' : l === 'golden' ? 'Golden hour' : 'Night'}</button>)}
//       <button className={pill(p.cinema)} onClick={() => p.setCinema(!p.cinema)}>{p.cinema ? '3D model' : 'Cinematic view'}</button>
//       {!p.cinema && <>
//         <button className={pill(p.mode === 'tour')} onClick={() => p.setMode(p.mode === 'tour' ? 'orbit' : 'tour')}>{p.mode === 'tour' ? 'Stop tour' : 'Drone tour'}</button>
//         {p.mode === 'tour' && <button className={pill(p.paused)} onClick={() => p.setPaused(!p.paused)}>{p.paused ? 'Resume' : 'Pause'}</button>}
//         <button className={pill(p.mode === 'fpv')} onClick={() => p.setMode(p.mode === 'fpv' ? 'orbit' : 'fpv')}>{p.mode === 'fpv' ? 'Exit FPV' : 'FPV mode'}</button>
//         <button className="pill" onClick={() => p.setFloor(null)}>Reset view</button>
//       </>}
//       <button className="pill" onClick={p.onBook}>Book a visit</button>
//     </nav>
//   </>);
// }
// */

// 'use client';
// import { Filter, FLOORS, Light, CamMode, Room, Unit, UNITS, inr } from '@/data/units';
// import FloorPlanSVG from './FloorPlanSVG';

// export interface UIControlsProps {
//   floor: number | null;
//   unit: Unit | null;
//   filter: Filter;
//   light: Light;
//   mode: CamMode;
//   paused: boolean;
//   cinema: boolean;
//   setFloor: (f: number | null) => void;
//   selectUnit: (id: string | null) => void;
//   setFilter: (f: Filter) => void;
//   setLight: (l: Light) => void;
//   setMode: (m: CamMode) => void;
//   setPaused: (p: boolean) => void;
//   setCinema: (c: boolean) => void;
//   onRoom: (r: Room) => void;
//   onBook: () => void;
//   onOpenInterior: (unit: Unit) => void;
// }

// const statusDot = (s: Unit['status']) =>
//   s === 'Available' ? 'bg-emerald-400' : s === 'Reserved' ? 'bg-amber-400' : 'bg-white/30';

// export default function UIControls({
//   floor, unit, filter, light, mode, cinema,
//   setFloor, selectUnit, setFilter, setLight, setMode, setCinema, onRoom, onBook, onOpenInterior,
// }: UIControlsProps) {
//   const floorUnits = (f: number) =>
//     UNITS.filter((u) => u.floor === f && (filter === 'All' || u.type === filter));

//   return (
//     <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
//       {/* Top Bar */}
//       <header className="flex flex-wrap items-center justify-between gap-3">
//         <div className="pointer-events-auto">
//           <h1 className="serif text-2xl tracking-wider text-white md:text-3xl">THE COLOSSEUM</h1>
//           <p className="text-[11px] uppercase tracking-[0.22em] text-white/65">
//             4 Floors · 12 Residences
//           </p>
//         </div>

//         {/* Center Segmented Nav */}
//         <div className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1">
//           <button
//             className={`pill border-0 text-xs uppercase tracking-wider ${!cinema && mode === 'orbit' ? 'bg-white text-[#101a24]' : 'text-white/80'}`}
//             onClick={() => { setCinema(false); setMode('orbit'); }}
//           >
//             Residences
//           </button>
//           <button
//             className={`pill border-0 text-xs uppercase tracking-wider ${!cinema && mode === 'tour' ? 'bg-white text-[#101a24]' : 'text-white/80'}`}
//             onClick={() => { setCinema(false); setMode('tour'); }}
//           >
//             Orbit
//           </button>
//           <button
//             className={`pill border-0 text-xs uppercase tracking-wider ${cinema ? 'bg-white text-[#101a24]' : 'text-white/80'}`}
//             onClick={() => setCinema(!cinema)}
//           >
//             Arrival
//           </button>
//         </div>

//         <button
//           onClick={onBook}
//           className="pointer-events-auto rounded-full bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-[#101a24] shadow-lg transition hover:bg-[#e9e2d3]"
//         >
//           Book a Viewing
//         </button>
//       </header>

//       {/* Middle / Right Panel: Choose a Floor */}
//       <aside className="pointer-events-auto ml-auto my-auto hidden w-72 flex-col gap-2 md:flex">
//         <div className="glass p-4">
//           <div className="mb-3 flex items-center justify-between">
//             <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/60">
//               Choose a Floor
//             </span>
//             <div className="flex gap-1">
//               {(['day', 'golden', 'night'] as Light[]).map((l) => (
//                 <button
//                   key={l}
//                   onClick={() => setLight(l)}
//                   title={`${l} lighting`}
//                   className={`h-2.5 w-2.5 rounded-full border border-white/40 transition ${
//                     light === l ? 'scale-125 bg-[#d9b26f]' : 'bg-white/20'
//                   }`}
//                 />
//               ))}
//             </div>
//           </div>

//           <div className="mb-3 flex flex-wrap gap-1">
//             {(['All', '1 BHK', '2 BHK', '3 BHK'] as Filter[]).map((f) => (
//               <button
//                 key={f}
//                 onClick={() => setFilter(f)}
//                 className={`rounded-full px-2.5 py-0.5 text-[11px] transition ${
//                   filter === f ? 'bg-[#d9b26f] text-[#101a24] font-medium' : 'bg-white/10 text-white/75 hover:bg-white/20'
//                 }`}
//               >
//                 {f}
//               </button>
//             ))}
//           </div>

//           <div className="flex flex-col gap-1.5">
//             {[...FLOORS].reverse().map((f) => {
//               const active = floor === f;
//               const list = floorUnits(f);
//               const avail = list.filter((u) => u.status === 'Available').length;
//               return (
//                 <div key={f} className="overflow-hidden rounded-xl border border-white/10 bg-black/20">
//                   <button
//                     onClick={() => setFloor(active ? null : f)}
//                     className={`flex w-full items-center justify-between px-3 py-2.5 text-left text-sm transition ${
//                       active ? 'bg-white text-[#101a24] font-medium' : 'text-white hover:bg-white/10'
//                     }`}
//                   >
//                     <span>Floor {f}</span>
//                     <span className={`text-[11px] ${active ? 'text-[#101a24]/70' : 'text-white/55'}`}>
//                       {avail} available
//                     </span>
//                   </button>
//                   {active && (
//                     <div className="flex flex-col gap-1 p-2">
//                       {list.map((u) => {
//                         const isSel = unit?.id === u.id;
//                         return (
//                           <button
//                             key={u.id}
//                             onClick={() => selectUnit(u.id)}
//                             className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
//                               isSel ? 'bg-[#d9b26f]/25 text-white ring-1 ring-[#d9b26f]' : 'text-white/80 hover:bg-white/10'
//                             }`}
//                           >
//                             <span className="flex items-center gap-2">
//                               <span className={`h-1.5 w-1.5 rounded-full ${statusDot(u.status)}`} />
//                               {u.id} · {u.type}
//                             </span>
//                             <span className="text-[11px] text-white/55">{u.wing}</span>
//                           </button>
//                         );
//                       })}
//                     </div>
//                   )}
//                 </div>
//               );
//             })}
//           </div>
//         </div>
//       </aside>

//       {/* Bottom-Left Floating Card */}
//       <footer className="flex flex-wrap items-end justify-between gap-4">
//         <div className="glass pointer-events-auto w-full max-w-sm p-4">
//           {unit ? (
//             <div className="flex flex-col gap-3">
//               <div className="flex items-start justify-between">
//                 <div>
//                   <p className="text-[11px] uppercase tracking-[0.18em] text-[#d9b26f]">
//                     Floor {unit.floor} · {unit.wing} Wing
//                   </p>
//                   <h2 className="serif text-2xl leading-tight">Unit {unit.id} — {unit.type}</h2>
//                   <p className="text-xs text-white/70">
//                     {unit.sqft.toLocaleString()} sq ft · {inr(unit.price)}
//                   </p>
//                 </div>
//                 <span className="rounded-full border border-white/20 px-2.5 py-0.5 text-[11px]">
//                   {unit.status}
//                 </span>
//               </div>

//               <FloorPlanSVG unit={unit} onRoom={onRoom} />

//               <div className="flex gap-2">
//                 <button
//                   onClick={() => onOpenInterior(unit)}
//                   className="flex-1 rounded-full bg-white py-2 text-xs font-semibold uppercase tracking-wider text-[#101a24] transition hover:bg-[#e9e2d3]"
//                 >
//                   Open 3D Floor Plan
//                 </button>
//                 <button
//                   onClick={() => selectUnit(null)}
//                   className="rounded-full border border-white/25 px-4 py-2 text-xs text-white/80 hover:bg-white/10"
//                 >
//                   Back
//                 </button>
//               </div>
//             </div>
//           ) : (
//             <div className="flex items-center justify-between gap-4">
//               <div>
//                 <p className="text-[11px] uppercase tracking-[0.18em] text-white/55">
//                   {floor ? `Floor ${floor} Selected` : 'Overview'}
//                 </p>
//                 <h2 className="serif text-2xl">
//                   {floor ? 'Select a Residence' : 'The Colosseum Residences'}
//                 </h2>
//                 <p className="text-xs text-white/65">
//                   {floor
//                     ? `${floorUnits(floor).length} units on this floor · Click a flat to inspect`
//                     : 'Choose a floor on the right to explore flats and 3D interiors.'}
//                 </p>
//               </div>
//             </div>
//           )}
//         </div>

//         <p className="hidden text-[10px] uppercase tracking-[0.2em] text-white/40 md:block">
//           Drag to orbit · Scroll to zoom
//         </p>
//       </footer>
//     </div>
//   );
// }

'use client';
import { Filter, FLOORS, Light, CamMode, Room, Unit, UNITS, inr } from '@/data/units';
import FloorPlanSVG from './FloorPlanSVG';

export interface UIControlsProps {
  floor: number | null;
  unit: Unit | null;
  filter: Filter;
  light: Light;
  mode: CamMode;
  paused: boolean;
  cinema: boolean;
  showFloorPlan: boolean;
  setShowFloorPlan: (v: boolean) => void;
  setFloor: (f: number | null) => void;
  selectUnit: (id: string | null) => void;
  setFilter: (f: Filter) => void;
  setLight: (l: Light) => void;
  setMode: (m: CamMode) => void;
  setPaused: (p: boolean) => void;
  setCinema: (c: boolean) => void;
  onRoom: (r: Room) => void;
  onBook: () => void;
  onOpenInterior: (unit: Unit) => void;
}

const statusDot = (s: Unit['status']) =>
  s === 'Available' ? 'bg-emerald-400' : s === 'Reserved' ? 'bg-amber-400' : 'bg-white/30';

export default function UIControls({
  floor, unit, filter, light, mode, cinema, showFloorPlan, setShowFloorPlan,
  setFloor, selectUnit, setFilter, setLight, setMode, setCinema, onRoom, onBook, onOpenInterior,
}: UIControlsProps) {
  const floorUnits = (f: number) =>
    UNITS.filter((u) => u.floor === f && (filter === 'All' || u.type === filter));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-4 md:p-6">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="pointer-events-auto">
          <h1 className="serif text-2xl tracking-wider text-white md:text-3xl">THE COLOSSEUM</h1>
          <p className="text-[11px] uppercase tracking-[0.22em] text-white/65">
            4 Floors · 2 BHK · 3 BHK · 4 BHK
          </p>
        </div>

        <div className="glass pointer-events-auto flex items-center gap-1 rounded-full p-1">
          <button
            className={`pill border-0 text-xs uppercase tracking-wider ${!cinema && mode === 'orbit' ? 'bg-white text-[#101a24]' : 'text-white/80'}`}
            onClick={() => { setCinema(false); setMode('orbit'); }}
          >
            Elevation
          </button>
          <button
            className={`pill border-0 text-xs uppercase tracking-wider ${!cinema && mode === 'tour' ? 'bg-white text-[#101a24]' : 'text-white/80'}`}
            onClick={() => { setCinema(false); setMode('tour'); }}
          >
            Orbit
          </button>
          <button
            className={`pill border-0 text-xs uppercase tracking-wider ${cinema ? 'bg-white text-[#101a24]' : 'text-white/80'}`}
            onClick={() => setCinema(!cinema)}
          >
            Arrival
          </button>
        </div>

        <button
          onClick={onBook}
          className="pointer-events-auto rounded-full bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-widest text-[#101a24] shadow-lg transition hover:bg-[#e9e2d3]"
        >
          Book a Viewing
        </button>
      </header>

      {/* Right Panel: Choose a Floor */}
      <aside className="pointer-events-auto my-auto ml-auto hidden w-72 flex-col gap-2 md:flex">
        <div className="glass p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/60">
              Choose a Floor
            </span>
            <div className="flex gap-1.5">
              {(['day', 'golden', 'night'] as Light[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLight(l)}
                  title={`${l} lighting`}
                  className={`h-2.5 w-2.5 rounded-full border border-white/40 transition ${
                    light === l ? 'scale-125 bg-[#d9b26f]' : 'bg-white/20'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="mb-3 flex flex-wrap gap-1">
            {(['All', '2 BHK', '3 BHK', '4 BHK'] as Filter[]).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] transition ${
                  filter === f ? 'bg-[#d9b26f] font-medium text-[#101a24]' : 'bg-white/10 text-white/75 hover:bg-white/20'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            {[...FLOORS].reverse().map((f) => {
              const active = floor === f;
              return (
                <button
                  key={f}
                  onClick={() => { setFloor(f); setShowFloorPlan(true); }}
                  className={`flex w-full items-center justify-between rounded-xl border border-white/10 px-3.5 py-2.5 text-left text-sm transition ${
                    active ? 'bg-white font-medium text-[#101a24]' : 'bg-black/20 text-white hover:bg-white/10'
                  }`}
                >
                  <span>Floor {f}</span>
                  <span className={`text-[11px] ${active ? 'text-[#101a24]/70' : 'text-white/55'}`}>
                    View Plan →
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Full Floor Plan Overlay (appears when a floor is clicked) */}
      {showFloorPlan && floor !== null && (
        <div
          className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowFloorPlan(false)}
        >
          <div
            className="glass w-full max-w-5xl p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#d9b26f]">
                  Full Floor Plan
                </p>
                <h2 className="serif text-3xl text-white">
                  Floor {floor} — 2 BHK · 3 BHK · 4 BHK
                </h2>
              </div>
              <button
                onClick={() => setShowFloorPlan(false)}
                className="rounded-full border border-white/25 px-4 py-1.5 text-xs uppercase tracking-wider text-white hover:bg-white/10"
              >
                Close Plan
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {floorUnits(floor).map((u) => (
                <div
                  key={u.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-white/15 bg-[#111922]/85 p-4"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs text-white/75">
                        <span className={`h-2 w-2 rounded-full ${statusDot(u.status)}`} />
                        Unit {u.id} · {u.wing} Wing
                      </span>
                      <span className="rounded-full border border-white/20 px-2 py-0.5 text-[10px]">
                        {u.status}
                      </span>
                    </div>
                    <h3 className="serif text-2xl text-white">{u.type}</h3>
                    <p className="mb-3 text-xs text-white/65">
                      RERA Carpet: {u.sqft.toLocaleString()} sq ft · {inr(u.price)}
                    </p>
                    <FloorPlanSVG unit={u} onRoom={onRoom} />
                  </div>

                  <button
                    onClick={() => {
                      selectUnit(u.id);
                      setShowFloorPlan(false);
                      onOpenInterior(u);
                    }}
                    className="w-full rounded-full bg-white py-2.5 text-xs font-semibold uppercase tracking-widest text-[#101a24] transition hover:bg-[#e9e2d3]"
                  >
                    Explore in 3D →
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Bottom-Left Compact Card */}
      <footer className="flex items-end justify-between">
        <div className="glass pointer-events-auto max-w-xs p-4">
          <p className="text-[11px] uppercase tracking-[0.18em] text-[#d9b26f]">
            {floor ? `Floor ${floor} Active` : 'Tower Overview'}
          </p>
          <p className="mt-1 text-xs text-white/75">
            {unit
              ? `Selected Unit ${unit.id} (${unit.type})`
              : 'Click any floor on the right to inspect its full floor plan and enter a flat in 3D.'}
          </p>
        </div>
        <p className="hidden text-[10px] uppercase tracking-[0.2em] text-white/40 md:block">
          Drag to orbit · Scroll to zoom
        </p>
      </footer>
    </div>
  );
}