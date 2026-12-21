'use client';

import dynamic from 'next/dynamic';
import { useMemo, useState } from 'react';
import { Compass, Info, MapPin, Sparkles, X } from 'lucide-react';
import {
  ARRIVAL_STOPS,
  FLOOR_TIERS,
  PROJECT,
  UNIT_CATALOG,
  floorDetailLine,
  floorStatus,
  floorSummary,
  floorTierFor,
  floorTitle,
  type AppTab,
  type Availability,
} from '@/data/project';
import type { InteriorRoom, UnitKey } from '@/data/interiors';
import type { Light } from '@/data/units';
import { ArrivalCardArt, MiniPlanThumb } from '@/components/MiniPlanThumb';
import BookingModal from '@/components/BookingModal';

const Scene = dynamic(() => import('@/components/Scene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#181d26] text-xs uppercase tracking-[0.28em] text-white/55">
      Loading The Colosseum…
    </div>
  ),
});

const CutawayScene = dynamic(() => import('@/components/CutawayScene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#2b2a26] text-xs uppercase tracking-[0.28em] text-white/60">
      Preparing Residence Cutaway…
    </div>
  ),
});

const RoomLiveModal = dynamic(() => import('@/components/RoomLiveModal'), {
  ssr: false,
});

function dotColor(status: Availability) {
  if (status === 'Available') return 'bg-[#7ee0a8]';
  if (status === 'Reserved') return 'bg-[#f3c669]';
  return 'bg-[#e37d72]';
}

export default function Home() {
  const [tab, setTab] = useState<AppTab>('residences');
  const [light, setLight] = useState<Light>('golden');
  const [heading, setHeading] = useState(0);
  const [focusKey, setFocusKey] = useState(0);

  // Floor panel & selection state
  const [expandedTierId, setExpandedTierId] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [hoveredFloor, setHoveredFloor] = useState<number | null>(null);

  // Active residence cutaway state
  const [cutawayFloor, setCutawayFloor] = useState<number>(27);
  const [unitKey, setUnitKey] = useState<UnitKey>('4bhk');

  // Arrival stop state
  const [activeStopId, setActiveStopId] = useState<string>('entrance');
  const [showDocket, setShowDocket] = useState(false);

  // 180° Live Room modal state
  const [liveRoomState, setLiveRoomState] = useState<{
    room: InteriorRoom;
    index: number;
    rooms: InteriorRoom[];
  } | null>(null);

  const [bookingOpen, setBookingOpen] = useState(false);

  const previewFloor = hoveredFloor ?? selectedFloor;
  const previewTier = useMemo(
    () => (previewFloor !== null ? floorTierFor(previewFloor) : null),
    [previewFloor],
  );
  const activeTierForCutaway = useMemo(
    () => floorTierFor(cutawayFloor),
    [cutawayFloor],
  );

  // Switch top segmented tabs (RESIDENCES / PENTHOUSE / ARRIVAL)
  const handleSwitchTab = (next: AppTab) => {
    setTab(next);
    setLiveRoomState(null);
    if (next === 'residences') {
      setSelectedFloor(null);
      setHoveredFloor(null);
      setFocusKey((k) => k + 1);
    } else if (next === 'crown') {
      const f = selectedFloor ?? 27;
      setCutawayFloor(f);
      setExpandedTierId(floorTierFor(f).id);
      setUnitKey(floorTierFor(f).featuredUnitKey);
    } else if (next === 'arrival') {
      setActiveStopId('entrance');
      setFocusKey((k) => k + 1);
    }
  };

  // Click a floor directly on the 3D tower OR enter via bottom-left preview card
  const enterFloorCutaway = (floor: number) => {
    const tier = floorTierFor(floor);
    setSelectedFloor(floor);
    setCutawayFloor(floor);
    setExpandedTierId(tier.id);
    setUnitKey(tier.featuredUnitKey);
    setTab('crown');
  };

  // Click a floor inside the right panel
  const handleFloorRowClick = (floor: number) => {
    const tier = floorTierFor(floor);
    if (tab === 'crown') {
      setCutawayFloor(floor);
      setSelectedFloor(floor);
      setUnitKey(tier.featuredUnitKey);
      return;
    }
    setSelectedFloor(floor);
    setExpandedTierId(tier.id);
    setFocusKey((k) => k + 1);
  };

  // Render at most 6 rows per expanded tier + summary line (matching video frame_01/02)
  const visibleFloorsForTier = (floors: number[]) => {
    if (floors.length <= 6) return { shown: floors, rest: 0 };
    return { shown: floors.slice(0, 6), rest: floors.length - 6 };
  };

  const activeUnitInfo =
    UNIT_CATALOG.find((u) => u.key === unitKey) ?? UNIT_CATALOG[0];

  const isCutaway = tab === 'crown';
  const isArrival = tab === 'arrival';

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#11151d] select-none">
      {/* 1. Primary 3D Tower & Arrival Scene (stays mounted & paused during cutaway for smooth transitions) */}
      <div
        className={`absolute inset-0 transition-opacity duration-500 ${
          isCutaway ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <Scene
          light={light}
          active={!isCutaway}
          selectedFloor={selectedFloor}
          hoveredFloor={hoveredFloor}
          onHoverFloor={setHoveredFloor}
          onSelectFloor={enterFloorCutaway}
          arrivalMode={isArrival}
          activeStopId={activeStopId}
          onPickStop={(id) => {
            setActiveStopId(id);
            setFocusKey((k) => k + 1);
          }}
          focusKey={focusKey}
          onHeadingChange={!isCutaway ? setHeading : undefined}
        />
      </div>

      {/* 2. Full-Screen Isometric 3D Dollhouse Cutaway (frames 03, 07, 09) */}
      {isCutaway && (
        <div className="absolute inset-0 animate-fade-up">
          <CutawayScene
            unitKey={unitKey}
            floor={cutawayFloor}
            light={light}
            onSelectRoom={(room, index, rooms) =>
              setLiveRoomState({ room, index, rooms })
            }
            onHeadingChange={setHeading}
          />
        </div>
      )}

      {/* Subtle top & bottom atmospheric readability scrims */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/50 via-black/18 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-44 bg-gradient-to-t from-black/70 via-black/28 to-transparent" />

      {/* 3. Persistent Minimal Top Navigation Bar (exact video layout!) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-5 pt-5 md:px-7 md:pt-6">
        {/* Left: Wordmark + subtle subline + rotating compass pill */}
        <div className="pointer-events-auto flex flex-col gap-3">
          <button
            onClick={() => handleSwitchTab('residences')}
            className="cursor-pointer text-left transition hover:opacity-85"
          >
            <h1 className="text-[13px] font-semibold uppercase tracking-[0.22em] text-white md:text-sm">
              {PROJECT.shortTitle}
            </h1>
            <p className="mt-0.5 whitespace-nowrap text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/75 md:text-[10px]">
              {PROJECT.subtitle}
            </p>
          </button>

          {/* Rotating North Compass Badge (frame_00!) */}
          <button
            onClick={() => setFocusKey((k) => k + 1)}
            title="Reset camera orientation"
            aria-label="Compass reset view"
            className="hud-glass-soft flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:border-white/40 hover:text-white"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 transition-transform duration-150"
              style={{ transform: `rotate(${-heading}deg)` }}
            >
              <polygon points="12,3 17,19 12,15.5 7,19" fill="currentColor" />
            </svg>
          </button>
        </div>

        {/* Center: Segmented Frosted Pill Tabs (RESIDENCES / PENTHOUSE / ARRIVAL) */}
        <nav
          aria-label="Experience mode"
          className="hud-glass pointer-events-auto hidden items-center gap-1 rounded-full p-1 sm:flex"
        >
          {(
            [
              { id: 'residences', label: 'Residences' },
              { id: 'crown', label: 'Penthouse' },
              { id: 'arrival', label: 'Arrival' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSwitchTab(item.id)}
                className={`cursor-pointer rounded-full px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] transition-all duration-200 ${
                  active
                    ? 'bg-white text-[#11151d] shadow-md'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Compact lighting switcher + solid white Book a Viewing pill */}
        <div className="pointer-events-auto flex items-center gap-2.5">
          <div
            className="hud-glass-soft hidden items-center gap-1.5 rounded-full px-2.5 py-2 md:flex"
            role="group"
            aria-label="Lighting"
          >
            {(['day', 'golden', 'night'] as Light[]).map((l) => (
              <button
                key={l}
                onClick={() => setLight(l)}
                title={`${l} lighting`}
                aria-label={`${l} lighting`}
                className={`h-2.5 w-2.5 cursor-pointer rounded-full transition-all ${
                  light === l
                    ? l === 'golden'
                      ? 'scale-125 bg-[#f4be75] ring-2 ring-white/40'
                      : l === 'day'
                        ? 'scale-125 bg-[#d9edff] ring-2 ring-white/40'
                        : 'scale-125 bg-[#8ca8eb] ring-2 ring-white/40'
                    : 'bg-white/30 hover:bg-white/60'
                }`}
              />
            ))}
          </div>

          <button
            onClick={() => setBookingOpen(true)}
            className="hud-pill-white cursor-pointer whitespace-nowrap rounded-full px-5 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em]"
          >
            Book a viewing
          </button>
        </div>
      </header>

      {/* Mobile Tab Bar */}
      <div className="pointer-events-auto fixed inset-x-0 top-[76px] z-30 flex justify-center sm:hidden">
        <div className="hud-glass flex items-center gap-1 rounded-full p-1">
          {(
            [
              { id: 'residences', label: 'Residences' },
              { id: 'crown', label: 'Penthouse' },
              { id: 'arrival', label: 'Arrival' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => handleSwitchTab(item.id)}
              className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] ${
                tab === item.id ? 'bg-white text-[#11151d]' : 'text-white/75'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Right Floating "CHOOSE A FLOOR" Frosted Accordion Panel (frames 00, 01, 02, 03, 07) */}
      {!isArrival && (
        <aside className="hud-glass pointer-events-auto fixed right-5 top-24 z-30 hidden w-[264px] max-h-[calc(100vh-140px)] flex-col overflow-hidden rounded-2xl md:flex md:right-7 md:top-24">
          <div className="border-b border-white/10 px-4 py-3">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-white/55">
              Choose a floor
            </p>
          </div>

          <div className="hud-scroll flex flex-col gap-0.5 overflow-y-auto p-2">
            {FLOOR_TIERS.map((tier) => {
              const isOpen =
                expandedTierId === tier.id ||
                (isCutaway && expandedTierId === null && activeTierForCutaway.id === tier.id);
              const { shown, rest } = visibleFloorsForTier(tier.floors);

              return (
                <div key={tier.id} className="flex flex-col">
                  <button
                    onClick={() =>
                      setExpandedTierId(isOpen ? null : tier.id)
                    }
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left transition-all duration-150 ${
                      isOpen
                        ? 'bg-white text-[#11151d] shadow-md'
                        : 'text-white/88 hover:bg-white/10'
                    }`}
                  >
                    <span className="text-[12.5px] font-medium">{tier.name}</span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        isOpen ? 'text-[#11151d]/65 font-medium' : 'text-white/50'
                      }`}
                    >
                      {tier.rangeLabel}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="my-1 flex flex-col gap-0.5 pl-1">
                      {shown.map((f) => {
                        const st = floorStatus(f);
                        const isActive = isCutaway
                          ? cutawayFloor === f
                          : selectedFloor === f || hoveredFloor === f;
                        return (
                          <button
                            key={f}
                            onMouseEnter={() => {
                              if (!isCutaway) setHoveredFloor(f);
                            }}
                            onMouseLeave={() => {
                              if (!isCutaway) setHoveredFloor(null);
                            }}
                            onClick={() => handleFloorRowClick(f)}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                              isActive
                                ? 'bg-white text-[#11151d] shadow-sm'
                                : 'text-white/82 hover:bg-white/10'
                            }`}
                          >
                            <div className="flex min-w-0 items-baseline gap-2">
                              <span className="text-[11.5px] font-semibold tabular-nums shrink-0">
                                Floor {f}
                              </span>
                              <span
                                className={`truncate text-[10px] ${
                                  isActive ? 'text-[#11151d]/60' : 'text-white/48'
                                }`}
                              >
                                {floorSummary(f)}
                              </span>
                            </div>
                            <span
                              title={st}
                              className={`ml-2 h-1.5 w-1.5 shrink-0 rounded-full ${dotColor(st)}`}
                            />
                          </button>
                        );
                      })}
                      {rest > 0 && (
                        <button
                          onClick={() =>
                            enterFloorCutaway(tier.floors[tier.floors.length - 1])
                          }
                          className="flex cursor-pointer items-center justify-between px-2.5 py-1.5 text-[10px] text-white/45 transition hover:text-white/80"
                        >
                          <span>
                            Floors {tier.floors[6]}–{tier.floors[tier.floors.length - 1]}
                          </span>
                          <span>{rest} more floors</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* 5. Bottom-Left Hover / Selection Preview Card in RESIDENCES Mode (exact match to frame_02!) */}
      {tab === 'residences' && previewFloor !== null && previewTier && (
        <button
          onClick={() => enterFloorCutaway(previewFloor)}
          className="animate-fade-up hud-glass pointer-events-auto fixed bottom-6 left-5 z-30 flex w-60 cursor-pointer flex-col overflow-hidden rounded-2xl text-left transition hover:border-white/35 md:left-7 md:bottom-7"
        >
          <div className="relative h-32 w-full overflow-hidden border-b border-white/10 bg-[#1a1f28]">
            <MiniPlanThumb
              unitKey={previewTier.featuredUnitKey}
              className="h-full w-full p-1.5"
            />
          </div>
          <div className="p-3.5">
            <p className="text-[13px] font-medium text-white">
              Floor {previewFloor} · {floorTitle(previewFloor)}
            </p>
            <p className="mt-0.5 text-[11px] text-white/60">
              {floorDetailLine(previewFloor)}
            </p>
            <p className="mt-2.5 flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-white/82">
              <span className={`h-1.5 w-1.5 rounded-full ${dotColor(floorStatus(previewFloor))}`} />
              {floorStatus(previewFloor).toUpperCase()} · CLICK TO ENTER
            </p>
          </div>
        </button>
      )}

      {/* Subtle Bottom-Left Hint when no floor is hovered in RESIDENCES mode */}
      {tab === 'residences' && previewFloor === null && (
        <div className="pointer-events-none fixed bottom-6 left-5 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-black/35 px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] text-white/80 backdrop-blur-md md:left-7 md:bottom-7">
          <Compass className="h-3.5 w-3.5 text-[#f0cf8e]" />
          <span>Drag to orbit · Hover or click any floor</span>
        </div>
      )}

      {/* 6. Bottom-Left Minimal Unit Switcher in PENTHOUSE / Cutaway Mode */}
      {isCutaway && (
        <div className="pointer-events-auto fixed bottom-6 left-5 z-30 flex flex-col gap-2 md:left-7 md:bottom-7">
          <div className="rounded-2xl border border-white/10 bg-black/40 px-4 py-2.5 backdrop-blur-md">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#f0cf8e]">
              {activeTierForCutaway.name} · Floor {cutawayFloor}
            </p>
            <h2 className="mt-0.5 text-xl font-medium tracking-tight text-white md:text-2xl">
              {activeUnitInfo.label}{' '}
              <span className="text-sm font-normal text-white/75">
                · {activeUnitInfo.rera} RERA
              </span>
            </h2>
          </div>

          <div className="hud-glass flex w-fit flex-wrap items-center gap-1 rounded-full p-1">
            {UNIT_CATALOG.map((u) => (
              <button
                key={u.key}
                onClick={() => setUnitKey(u.key)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[10.5px] font-semibold tracking-wide transition ${
                  unitKey === u.key
                    ? 'bg-white text-[#11151d]'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {u.shortLabel}
              </button>
            ))}
          </div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/75 drop-shadow">
            Click numbered pins (01–06) for live 180° room view
          </p>
        </div>
      )}

      {/* 7. Bottom Arrival Experience Dock (exact match to reference frame_13!) */}
      {isArrival && (
        <section className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col gap-3 px-5 pb-6 md:px-7 md:pb-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/65">
                Arrival
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <h2 className="text-3xl font-medium tracking-tight text-white md:text-4xl">
                  Arrival
                </h2>
                <span className="serif text-xl italic text-white/75 md:text-2xl">
                  · The Colosseum
                </span>
              </div>
            </div>

            <button
              onClick={() => setShowDocket(true)}
              className="hud-glass pointer-events-auto flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white transition hover:border-white/40 hover:bg-white/15"
            >
              <Info className="h-3.5 w-3.5 text-[#f0cf8e]" />
              Township docket & specs
            </button>
          </div>

          <div className="pointer-events-auto grid max-w-4xl grid-cols-1 gap-2.5 sm:grid-cols-3">
            {ARRIVAL_STOPS.map((stop) => {
              const active = activeStopId === stop.id;
              return (
                <button
                  key={stop.id}
                  onClick={() => {
                    setActiveStopId(stop.id);
                    setFocusKey((k) => k + 1);
                  }}
                  className={`hud-glass flex cursor-pointer items-center gap-3 overflow-hidden rounded-2xl p-2 text-left transition-all duration-200 ${
                    active
                      ? 'border-white/75 bg-[#1b2029]/82 ring-1 ring-white/45'
                      : 'hover:border-white/35 hover:bg-[#191e27]/72'
                  }`}
                >
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-xl border border-white/10">
                    <ArrivalCardArt stopId={stop.id} />
                  </div>
                  <div className="min-w-0 pr-1">
                    <p className="truncate text-[13px] font-semibold text-white">
                      {stop.title}
                    </p>
                    <p className="mt-0.5 truncate text-[10.5px] text-white/60">
                      {stop.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Quiet bottom-right developer mark matching reference frame_00 */}
      <div className="pointer-events-none fixed bottom-6 right-5 z-20 hidden text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/42 md:block md:right-7 md:bottom-7">
        Krisala × Hiranandani · North Hinjawadi
      </div>

      {/* 8. Live 180° Panoramic Room View Modal (frames 04, 05, 08, 10) */}
      {liveRoomState && (
        <RoomLiveModal
          unitKey={unitKey}
          unitLabel={activeUnitInfo.label}
          unitRera={activeUnitInfo.rera}
          floor={cutawayFloor}
          tierName={activeTierForCutaway.name}
          room={liveRoomState.room}
          roomIndex={liveRoomState.index}
          rooms={liveRoomState.rooms}
          lighting={light}
          onSelectRoom={(nextId) => {
            const idx = liveRoomState.rooms.findIndex((r) => r.id === nextId);
            if (idx !== -1) {
              setLiveRoomState({
                room: liveRoomState.rooms[idx],
                index: idx + 1,
                rooms: liveRoomState.rooms,
              });
            }
          }}
          onClose={() => setLiveRoomState(null)}
          onBook={() => {
            setLiveRoomState(null);
            setBookingOpen(true);
          }}
        />
      )}

      {/* 9. Official PDF Township Docket Drawer (connectivity, specs & 50+ amenities) */}
      {showDocket && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
          onClick={() => setShowDocket(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="hud-scroll animate-fade-up hud-glass flex h-full w-full max-w-md flex-col gap-6 overflow-y-auto rounded-l-3xl border-r-0 p-6 md:p-7"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#f0cf8e]">
                  {PROJECT.brand}
                </p>
                <h2 className="serif mt-1 text-3xl font-medium text-white">
                  Official Project Docket
                </h2>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-white/60">
                  <MapPin className="h-3.5 w-3.5" />
                  {PROJECT.location}
                </p>
              </div>
              <button
                onClick={() => setShowDocket(false)}
                aria-label="Close docket"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/5 text-white/80 hover:bg-white hover:text-[#11151d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-white/55">
                Seamless Connectivity
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {PROJECT.connectivity.map((c) => (
                  <div
                    key={c.label}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-3"
                  >
                    <p className="text-lg font-medium text-[#f0cf8e]">{c.time}</p>
                    <p className="text-[11px] text-white/70">{c.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-white/55">
                Tower E Specifications
              </h3>
              <ul className="mt-3 space-y-2 text-xs text-white/78">
                {PROJECT.specs.map((s) => (
                  <li key={s} className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-[#f0cf8e]" />
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-white/55">
                50+ Resort & Township Amenities
              </h3>
              <div className="mt-3 space-y-3 text-xs">
                <div>
                  <p className="mb-1.5 font-medium text-white/90">Podium Level</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PROJECT.podiumAmenities.map((a) => (
                      <span
                        key={a}
                        className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] text-white/75"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 font-medium text-white/90">Indoor Clubhouse</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PROJECT.clubhouseAmenities.map((a) => (
                      <span
                        key={a}
                        className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] text-white/75"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 font-medium text-white/90">Ground Level</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PROJECT.groundAmenities.map((a) => (
                      <span
                        key={a}
                        className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[10.5px] text-white/75"
                      >
                        {a}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-auto border-t border-white/10 pt-4">
              <button
                onClick={() => {
                  setShowDocket(false);
                  setBookingOpen(true);
                }}
                className="hud-pill-white w-full cursor-pointer rounded-full py-3 text-xs font-semibold uppercase tracking-[0.18em]"
              >
                Book a Private Viewing
              </button>
              <p className="mt-3 text-center text-[10px] tracking-[0.16em] text-white/45">
                {PROJECT.phone} · {PROJECT.website}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 10. Booking Modal */}
      {bookingOpen && (
        <BookingModal
          initialFloor={isCutaway ? cutawayFloor : selectedFloor ?? 27}
          initialUnitKey={unitKey}
          onClose={() => setBookingOpen(false)}
        />
      )}
    </main>
  );
}
