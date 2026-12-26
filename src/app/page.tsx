'use client';

import dynamic from 'next/dynamic';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Footprints,
  Grid,
  Info,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ARRIVAL_STOPS,
  FLOOR_TIERS,
  PROJECT,
  floorDetailLine,
  floorStatus,
  floorSummary,
  floorTierFor,
  floorTitle,
  getTowerFloorPlan,
  type AppTab,
  type Availability,
  type FloorFlat,
} from '@/data/project';
import type { InteriorRoom, UnitKey } from '@/data/interiors';
import type { Light } from '@/data/units';
import { ArrivalCardArt, TowerFloorPlanThumb } from '@/components/MiniPlanThumb';
import BookingModal from '@/components/BookingModal';
import { useIsMobileDevice } from '@/lib/useIsMobileDevice';

const Scene = dynamic(() => import('@/components/Scene'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#181d26] text-xs uppercase tracking-[0.28em] text-white/55">
      Loading The Colosseum…
    </div>
  ),
});

const RoomLiveModal = dynamic(() => import('@/components/RoomLiveModal'), {
  ssr: false,
});

const WalkthroughScene = dynamic(() => import('@/components/WalkthroughScene'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c111a] text-xs uppercase tracking-[0.28em] text-white/60">
      Entering Apartment Walkthrough…
    </div>
  ),
});

const FullFloorPlanView = dynamic(() => import('@/components/FullFloorPlanView'), {
  ssr: false,
  loading: () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0d1015] text-xs uppercase tracking-[0.28em] text-white/60">
      Loading Full Floor Plan…
    </div>
  ),
});

function dotColor(status: Availability) {
  if (status === 'Available') return 'bg-[#7ee0a8]';
  if (status === 'Reserved') return 'bg-[#f3c669]';
  return 'bg-[#e37d72]';
}

export default function Home() {
  const [tab, setTab] = useState<AppTab>('residences');
  const [light, setLight] = useState<Light>('golden');
  const compassRef = useRef<SVGSVGElement | null>(null);
  const [focusKey, setFocusKey] = useState(0);

  // Floor panel & selection state
  const [expandedTierId, setExpandedTierId] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<number | null>(null);
  const [hoveredFloor, setHoveredFloor] = useState<number | null>(null);

  // Active in-building sliced floor & selected apartment state
  const [cutawayFloor, setCutawayFloor] = useState<number>(27);
  const [selectedFlatId, setSelectedFlatId] = useState<string | null>(null);
  const [hoveredFlatId, setHoveredFlatId] = useState<string | null>(null);

  // Smooth cinematic camera walkthrough state (auto-plays on every floor & apartment!)
  const [tourPlaying, setTourPlaying] = useState(true);
  const [tourSpeed, setTourSpeed] = useState(1);
  const [tourResetKey, setTourResetKey] = useState(0);
  const [tourLabel, setTourLabel] = useState('Floor Overview');
  const tourProgressRef = useRef<HTMLDivElement | null>(null);

  // Arrival stop state
  const [activeStopId, setActiveStopId] = useState<string>('entrance');
  const [showDocket, setShowDocket] = useState(false);

  // Full Floor Plan (Blender Blueprint) & Verified Door-by-Door Walkthrough state
  const [fullFloorPlanOpen, setFullFloorPlanOpen] = useState(false);
  const [walkthroughFlat, setWalkthroughFlat] = useState<FloorFlat | null>(null);
  const [liveRoomState, setLiveRoomState] = useState<{
    flat: FloorFlat;
    room: InteriorRoom;
    index: number;
    rooms: InteriorRoom[];
  } | null>(null);

  const [bookingOpen, setBookingOpen] = useState(false);
  const isMobile = useIsMobileDevice();
  const isOverlayFullScreen = Boolean(walkthroughFlat || fullFloorPlanOpen);
  // Keep only 1 WebGL context alive on mobile to avoid iOS/Android GPU memory crashes & lag
  const mountMainScene = !(isMobile && isOverlayFullScreen);

  const isCutaway = tab === 'crown';
  const isArrival = tab === 'arrival';

  const previewFloor = hoveredFloor ?? selectedFloor;
  const previewTier = useMemo(
    () => (previewFloor !== null ? floorTierFor(previewFloor) : null),
    [previewFloor],
  );
  const activeTierForCutaway = useMemo(
    () => floorTierFor(cutawayFloor),
    [cutawayFloor],
  );
  const activePlan = useMemo(
    () => getTowerFloorPlan(cutawayFloor),
    [cutawayFloor],
  );
  const activeFlat = useMemo(
    () =>
      selectedFlatId
        ? activePlan.flats.find((f) => f.id === selectedFlatId) ?? null
        : null,
    [activePlan, selectedFlatId],
  );

  // Switch top segmented tabs (RESIDENCES / FLOOR PLAN / ARRIVAL)
  const handleSwitchTab = (next: AppTab) => {
    setTab(next);
    setLiveRoomState(null);
    setHoveredFlatId(null);
    if (next === 'residences') {
      setSelectedFloor(null);
      setHoveredFloor(null);
      setSelectedFlatId(null);
      setFocusKey((k) => k + 1);
    } else if (next === 'crown') {
      const f = selectedFloor ?? cutawayFloor ?? 27;
      setCutawayFloor(f);
      setSelectedFlatId(null);
      setExpandedTierId(floorTierFor(f).id);
      setTourLabel('Floor Overview');
      setTourResetKey((k) => k + 1);
      setTourPlaying(true);
      setFocusKey((k) => k + 1);
    } else if (next === 'arrival') {
      setSelectedFlatId(null);
      setActiveStopId('entrance');
      setFocusKey((k) => k + 1);
    }
  };

  // Enter full multi-apartment floor plan directly ON TOP OF Tower E
  const enterFloorCutaway = useCallback((floor: number) => {
    const tier = floorTierFor(floor);
    setSelectedFloor(floor);
    setCutawayFloor(floor);
    setSelectedFlatId(null);
    setHoveredFlatId(null);
    setExpandedTierId(tier.id);
    setTab('crown');
    setTourLabel('Floor Overview');
    setTourResetKey((k) => k + 1);
    setTourPlaying(true);
    setFocusKey((k) => k + 1);
  }, []);

  // Click a floor inside the right panel
  const handleFloorRowClick = (floor: number) => {
    const tier = floorTierFor(floor);
    if (tab === 'crown') {
      setCutawayFloor(floor);
      setSelectedFloor(floor);
      setSelectedFlatId(null);
      setHoveredFlatId(null);
      setTourLabel('Floor Overview');
      setTourResetKey((k) => k + 1);
      setTourPlaying(true);
      setFocusKey((k) => k + 1);
      return;
    }
    setSelectedFloor(floor);
    setExpandedTierId(tier.id);
    setFocusKey((k) => k + 1);
  };

  const handleSelectFlat = useCallback((flat: FloorFlat) => {
    setSelectedFlatId(flat.id);
    setHoveredFlatId(null);
    setTourPlaying(false);
    // Drop the user straight through the front door into the eye-level room-by-room walkthrough!
    setWalkthroughFlat(flat);
  }, []);

  const handleTourPause = useCallback(() => {
    setTourPlaying(false);
  }, []);

  const stepFlat = (delta: number) => {
    const list = activePlan.flats;
    if (list.length === 0) return;
    const idx = selectedFlatId ? list.findIndex((f) => f.id === selectedFlatId) : -1;
    const nextIdx = idx === -1 ? 0 : (idx + delta + list.length) % list.length;
    handleSelectFlat(list[nextIdx]);
  };

  const handlePickStop = useCallback((id: string) => {
    setActiveStopId(id);
    setFocusKey((k) => k + 1);
  }, []);

  const handleSelectRoom = useCallback(
    (
      flat: FloorFlat,
      room: InteriorRoom,
      index: number,
      rooms: InteriorRoom[],
    ) => {
      setLiveRoomState({ flat, room, index, rooms });
    },
    [],
  );

  const visibleFloorsForTier = (floors: number[]) => {
    if (floors.length <= 6) return { shown: floors, rest: 0 };
    return { shown: floors.slice(0, 6), rest: floors.length - 6 };
  };

  const bookingUnitKey: UnitKey = activeFlat?.unitKey ?? '4bhk-std';

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-[#11151d] select-none">
      {/* Single unified persistent 3D WebGL world — unmounts behind opaque fullscreen overlays on mobile */}
      <div className="absolute inset-0">
        {mountMainScene && (
          <Scene
            light={light}
            active={!isOverlayFullScreen}
            sliceFloor={isCutaway ? cutawayFloor : null}
            selectedFloor={selectedFloor}
            hoveredFloor={hoveredFloor}
            onHoverFloor={setHoveredFloor}
            onSelectFloor={enterFloorCutaway}
            selectedFlatId={isCutaway ? selectedFlatId : null}
            hoveredFlatId={hoveredFlatId}
            onHoverFlat={setHoveredFlatId}
            onSelectFlat={handleSelectFlat}
            onSelectRoom={handleSelectRoom}
            arrivalMode={isArrival}
            activeStopId={activeStopId}
            onPickStop={handlePickStop}
            focusKey={focusKey}
            compassRef={compassRef}
            tourPlaying={isCutaway && tourPlaying && !walkthroughFlat && !liveRoomState}
            tourSpeed={tourSpeed}
            tourResetKey={tourResetKey}
            onTourPause={handleTourPause}
            onTourLabelChange={setTourLabel}
            tourProgressRef={tourProgressRef}
          />
        )}
      </div>

      {/* Subtle top & bottom atmospheric readability scrims */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-black/50 via-black/18 to-transparent" />
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 h-44 bg-gradient-to-t from-black/72 via-black/28 to-transparent" />

      {/* Persistent Minimal Top Navigation Bar */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between px-5 pt-5 md:px-7 md:pt-6">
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

          <button
            onClick={() => setFocusKey((k) => k + 1)}
            title="Reset camera orientation"
            aria-label="Compass reset view"
            className="hud-glass-soft flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/85 transition hover:border-white/40 hover:text-white"
          >
            <svg
              ref={compassRef}
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 will-change-transform"
            >
              <polygon points="12,3 17,19 12,15.5 7,19" fill="currentColor" />
            </svg>
          </button>
        </div>

        <nav
          aria-label="Experience mode"
          className="hud-glass pointer-events-auto hidden items-center gap-1 rounded-full p-1 sm:flex"
        >
          {(
            [
              { id: 'residences', label: 'Residences' },
              { id: 'crown', label: 'Floor plan' },
              { id: 'arrival', label: 'Arrival' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSwitchTab(item.id)}
                className={`cursor-pointer whitespace-nowrap rounded-full px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] transition-all duration-200 ${
                  active
                    ? 'bg-white text-[#11151d] shadow-md'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setFullFloorPlanOpen(true)}
            className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#f0cf8e] transition-all duration-200 hover:bg-white/10 hover:text-white"
          >
            <Grid className="h-3.5 w-3.5" />
            Full plan
          </button>
        </nav>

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
      <div className="pointer-events-auto fixed inset-x-0 top-[76px] z-30 flex justify-center px-3 sm:hidden">
        <div className="hud-glass flex items-center gap-0.5 rounded-full p-1">
          {(
            [
              { id: 'residences', label: 'Residences' },
              { id: 'crown', label: 'Floor plan' },
              { id: 'arrival', label: 'Arrival' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => handleSwitchTab(item.id)}
              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] ${
                tab === item.id ? 'bg-white text-[#11151d]' : 'text-white/75'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFullFloorPlanOpen(true)}
            className="flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#f0cf8e]"
          >
            <Grid className="h-3 w-3" />
            Full plan
          </button>
        </div>
      </div>

      {/* Right Floating "CHOOSE A FLOOR" Accordion Panel */}
      {!isArrival && (
        <aside className="hud-glass pointer-events-auto fixed right-5 top-24 z-30 hidden w-[268px] max-h-[calc(100vh-140px)] flex-col overflow-hidden rounded-2xl md:flex md:right-7 md:top-24">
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
                    onClick={() => setExpandedTierId(isOpen ? null : tier.id)}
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
                              <span className="shrink-0 text-[11.5px] font-semibold tabular-nums">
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

      {/* Bottom-Left Hover / Selection Preview Card in RESIDENCES Mode (now shows ALL apartments on that floor!) */}
      {tab === 'residences' && previewFloor !== null && previewTier && (
        <button
          onClick={() => enterFloorCutaway(previewFloor)}
          className="animate-fade-up hud-glass pointer-events-auto fixed bottom-6 left-5 z-30 flex w-64 cursor-pointer flex-col overflow-hidden rounded-2xl text-left transition hover:border-white/35 md:left-7 md:bottom-7"
        >
          <div className="relative h-36 w-full overflow-hidden border-b border-white/10 bg-[#171b22]">
            <TowerFloorPlanThumb floor={previewFloor} className="h-full w-full p-1" />
          </div>
          <div className="p-3.5">
            <p className="text-[13px] font-medium text-white">
              Floor {previewFloor} · {floorTitle(previewFloor)}
            </p>
            <p className="mt-0.5 text-[11px] text-white/60">
              {floorDetailLine(previewFloor)}
            </p>
            <p className="mt-2.5 flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.18em] text-white/82">
              <span
                className={`h-1.5 w-1.5 rounded-full ${dotColor(floorStatus(previewFloor))}`}
              />
              {getTowerFloorPlan(previewFloor).flats.length} APARTMENTS · CLICK TO OPEN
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

      {/* Bottom-Left Multi-Apartment Floor Selector / In-Building Apartment Tour Controls */}
      {isCutaway && (
        <div className="pointer-events-auto fixed bottom-6 left-5 z-30 flex max-w-[calc(100vw-2.5rem)] flex-col gap-2 md:left-7 md:bottom-7">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (activeFlat) {
                  setSelectedFlatId(null);
                  setTourLabel('Floor Overview');
                  setTourResetKey((k) => k + 1);
                  setTourPlaying(true);
                  setFocusKey((k) => k + 1);
                } else {
                  handleSwitchTab('residences');
                }
              }}
              className="hud-glass flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white hover:text-[#11151d]"
            >
              <ArrowLeft className="h-3 w-3" />
              {activeFlat ? `All flats · Floor ${cutawayFloor}` : 'Full tower'}
            </button>

            {activeFlat && (
              <button
                onClick={() => setWalkthroughFlat(activeFlat)}
                className="hud-pill-white flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em]"
              >
                <Footprints className="h-3.5 w-3.5" />
                360° Walkthrough
              </button>
            )}

            <button
              onClick={() => setFullFloorPlanOpen(true)}
              className="hud-glass flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white hover:text-[#11151d]"
            >
              <Grid className="h-3.5 w-3.5 text-[#f0cf8e]" />
              Full Floor Plan
            </button>
          </div>

          <div className="rounded-2xl border border-white/12 bg-black/45 px-4 py-2.5 backdrop-blur-md">
            <p className="text-[9.5px] font-semibold uppercase tracking-[0.22em] text-[#f0cf8e]">
              {activeFlat
                ? `Floor ${cutawayFloor} · ${activeFlat.wing}`
                : activePlan.planTitle}
            </p>
            <h2 className="mt-0.5 text-lg font-medium tracking-tight text-white md:text-xl">
              {activeFlat ? (
                <>
                  Flat {activeFlat.id} · {activeFlat.label}{' '}
                  <span className="text-sm font-normal text-white/75">
                    · {activeFlat.rera} RERA
                  </span>
                </>
              ) : (
                activePlan.subtitle
              )}
            </h2>
          </div>

          {/* All flats on this exact floor (2 / 3 / 4 units matching official PDF pp. 33–36!) */}
          <div className="hud-glass flex w-fit flex-wrap items-center gap-1 rounded-full p-1">
            {activePlan.flats.map((flat) => {
              const isSel = selectedFlatId === flat.id;
              return (
                <button
                  key={flat.id}
                  onMouseEnter={() => setHoveredFlatId(flat.id)}
                  onMouseLeave={() => setHoveredFlatId(null)}
                  onClick={() => handleSelectFlat(flat)}
                  className={`flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10.5px] font-semibold tracking-wide transition ${
                    isSel
                      ? 'bg-white text-[#11151d]'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${dotColor(flat.status)}`} />
                  {flat.id} · {flat.label}
                </button>
              );
            })}
          </div>

          {/* Smooth Cinematic Camera Walkthrough Playback Bar */}
          <div className="hud-glass flex w-fit flex-wrap items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5">
            <button
              type="button"
              onClick={() => setTourPlaying((p) => !p)}
              aria-label={tourPlaying ? 'Pause camera walkthrough' : 'Play camera walkthrough'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-white text-[#11151d] transition hover:bg-[#f0cf8e]"
            >
              {tourPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 translate-x-[1px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setTourResetKey((k) => k + 1);
                setTourPlaying(true);
              }}
              title="Replay walkthrough"
              aria-label="Replay walkthrough"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/8 text-white/80 transition hover:bg-white/20 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
            </button>

            <div className="flex flex-col gap-1 px-1">
              <div className="flex items-center justify-between gap-4 text-[9.5px] uppercase tracking-[0.16em]">
                <span className="font-semibold text-white">{tourLabel}</span>
                <span className="text-[#f0cf8e]">
                  {tourPlaying ? (activeFlat ? 'Touring flat' : 'Floor sweep') : 'Paused'}
                </span>
              </div>
              <div className="h-1 w-36 overflow-hidden rounded-full bg-white/18 sm:w-44">
                <div
                  ref={tourProgressRef}
                  className="h-full w-full origin-left bg-[#f0cf8e] will-change-transform"
                  style={{ transform: 'scaleX(0)' }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                setTourSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 0.65 : 1))
              }
              className="cursor-pointer rounded-full border border-white/18 bg-white/8 px-2.5 py-1 text-[9.5px] font-semibold tabular-nums text-white/85 transition hover:bg-white/20"
            >
              {tourSpeed === 0.65 ? '0.6×' : tourSpeed === 1.5 ? '1.5×' : '1×'}
            </button>

            <div className="flex items-center gap-1 border-l border-white/15 pl-2">
              <button
                type="button"
                onClick={() => stepFlat(-1)}
                title="Previous apartment"
                aria-label="Previous apartment"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/8 text-white/80 transition hover:bg-white hover:text-[#11151d]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepFlat(1)}
                title="Next apartment"
                aria-label="Next apartment"
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-white/8 text-white/80 transition hover:bg-white hover:text-[#11151d]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <p className="text-[10px] uppercase tracking-[0.18em] text-white/75 drop-shadow">
            {activeFlat
              ? 'Smooth auto-tour active · Drag anytime to pause & inspect, or click 360° Walkthrough'
              : 'Gliding across every flat · Click an apartment to enter its close-up walkthrough'}
          </p>
        </div>
      )}

      {/* Bottom Arrival Experience Dock */}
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

      <div className="pointer-events-none fixed bottom-6 right-5 z-20 hidden text-[9.5px] font-medium uppercase tracking-[0.2em] text-white/42 md:block md:right-7 md:bottom-7">
        Krisala × Hiranandani · North Hinjawadi
      </div>

      {/* Full Floor Plan Viewer (Exact Blender multi-apartment blueprint + Floor 1–27 picker) */}
      {fullFloorPlanOpen && (
        <FullFloorPlanView
          floor={cutawayFloor}
          light={light}
          onChangeFloor={(f) => {
            setCutawayFloor(f);
            setSelectedFloor(f);
            setSelectedFlatId(null);
          }}
          onChangeLight={setLight}
          onEnterWalkthrough={(flat) => {
            setFullFloorPlanOpen(false);
            setSelectedFlatId(flat.id);
            setWalkthroughFlat(flat);
          }}
          onClose={() => setFullFloorPlanOpen(false)}
          onBook={() => {
            setFullFloorPlanOpen(false);
            setBookingOpen(true);
          }}
        />
      )}

      {/* Eye-level verified 0-hit door-by-door room walkthrough for ANY apartment */}
      {walkthroughFlat && (
        <WalkthroughScene
          floor={cutawayFloor}
          flat={walkthroughFlat}
          floorFlats={activePlan.flats}
          light={light}
          onChangeLight={setLight}
          onSwitchFlat={(nextFlat) => {
            setSelectedFlatId(nextFlat.id);
            setWalkthroughFlat(nextFlat);
          }}
          onOpenFloorPlan={() => {
            setWalkthroughFlat(null);
            setFullFloorPlanOpen(true);
          }}
          onExit={() => {
            setWalkthroughFlat(null);
            setSelectedFlatId(null);
            setTourLabel('Floor Overview');
            setTourResetKey((k) => k + 1);
            setTourPlaying(true);
            setFocusKey((k) => k + 1);
          }}
          onBook={() => {
            setWalkthroughFlat(null);
            setBookingOpen(true);
          }}
        />
      )}

      {/* Live 180° Panoramic Room View Modal */}
      {liveRoomState && (
        <RoomLiveModal
          unitKey={liveRoomState.flat.unitKey}
          unitLabel={`Flat ${liveRoomState.flat.id} · ${liveRoomState.flat.label}`}
          unitRera={liveRoomState.flat.rera}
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
                flat: liveRoomState.flat,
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

      {/* Official PDF Township Docket Drawer */}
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

      {/* Booking Modal */}
      {bookingOpen && (
        <BookingModal
          initialFloor={isCutaway ? cutawayFloor : selectedFloor ?? 27}
          initialUnitKey={bookingUnitKey}
          onClose={() => setBookingOpen(false)}
        />
      )}
    </main>
  );
}
