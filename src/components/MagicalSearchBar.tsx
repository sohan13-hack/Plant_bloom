import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { RoomType, SunlightLevel, WateringLevel, Plant } from '../types';
import { formatINR } from '../utils/storage';
import { searchPlantsFuzzy } from '../utils/search';
import { PlantMedia } from './BotanicalArt';

export interface ShopFilters {
  maxPrice: number;
  sunlight: SunlightLevel | 'All';
  watering: WateringLevel | 'All';
  petSafeOnly: boolean;
  room: RoomType | 'All';
}

interface MagicalSearchBarProps {
  plants: Plant[];
  isNight: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  filters: ShopFilters;
  onFiltersChange: (f: ShopFilters) => void;
  onInspectPlant: (plant: Plant) => void;
  onSurpriseMe: (e: React.MouseEvent<HTMLButtonElement>) => void;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const PLACEHOLDERS = [
  'Search Supari, Coconut, Mango, Lemon…',
  'Find your green bestie…',
  'Try "assam supari" or "govardhan"…',
  'Find pet-safe desk plants…',
];

const POLLEN = [
  { x: '12%', y: '-10px', px: '-18px', py: '-38px', delay: '0s', c: '#C6FF3D' },
  { x: '34%', y: '100%', px: '24px', py: '-44px', delay: '0.4s', c: '#FF7FA8' },
  { x: '58%', y: '-8px', px: '18px', py: '-34px', delay: '0.8s', c: '#C8B6FF' },
  { x: '82%', y: '100%', px: '-20px', py: '-42px', delay: '0.2s', c: '#C6FF3D' },
  { x: '94%', y: '20%', px: '26px', py: '-28px', delay: '1.1s', c: '#FFD166' },
];

export const MagicalSearchBar: React.FC<MagicalSearchBarProps> = ({
  plants,
  isNight,
  query,
  onQueryChange,
  filters,
  onFiltersChange,
  onInspectPlant,
  onSurpriseMe,
  inputRef,
}) => {
  const [focused, setFocused] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % PLACEHOLDERS.length);
    }, 3200);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setFocused(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const suggestions = useMemo(() => {
    if (!query.trim()) return plants.slice(0, 5);
    return searchPlantsFuzzy(plants, query).slice(0, 6);
  }, [plants, query]);

  const handleVoiceSearch = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote('Voice search is not supported in this browser — try typing instead!');
      window.setTimeout(() => setVoiceNote(null), 3500);
      return;
    }

    if (listening) {
      setListening(false);
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        start: () => void;
        onresult: (ev: { results: { 0: { 0: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
      };
      rec.lang = 'en-IN';
      rec.interimResults = false;
      setListening(true);
      setVoiceNote('Listening… say a plant name like "Monstera" or "Lavender"');
      rec.onresult = (ev) => {
        const text = ev.results[0][0].transcript;
        onQueryChange(text);
        setFocused(true);
        setVoiceNote(null);
      };
      rec.onerror = () => {
        setListening(false);
        setVoiceNote('Could not hear audio — please try typing.');
        window.setTimeout(() => setVoiceNote(null), 3000);
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const activeFilterCount =
    (filters.maxPrice < 2500 ? 1 : 0) +
    (filters.sunlight !== 'All' ? 1 : 0) +
    (filters.watering !== 'All' ? 1 : 0) +
    (filters.petSafeOnly ? 1 : 0) +
    (filters.room !== 'All' ? 1 : 0);

  return (
    <div id="search" ref={wrapperRef} className="relative mx-auto w-full max-w-[1040px]">
      {/* Blooming vine border & pollen wrapper */}
      <div
        className={`relative rounded-2xl p-[2px] transition-all duration-300 ${
          focused
            ? 'pb-holo-border shadow-[0_0_32px_rgba(198,255,61,0.38)] scale-[1.01]'
            : 'bg-[var(--pb-border)]'
        }`}
      >
        {/* Corner blooming flowers (appear when focused) */}
        <svg
          width="28"
          height="28"
          viewBox="0 0 28 28"
          className={`pointer-events-none absolute -top-3 -left-3 z-20 transition-all duration-500 ${
            focused ? 'scale-100 opacity-100 rotate-12' : 'scale-0 opacity-0'
          }`}
          aria-hidden="true"
        >
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="14" cy="7" rx="4.5" ry="6" fill="#FF7FA8" transform={`rotate(${a} 14 14)`} />
          ))}
          <circle cx="14" cy="14" r="4" fill="#C6FF3D" />
        </svg>
        <svg
          width="26"
          height="26"
          viewBox="0 0 28 28"
          className={`pointer-events-none absolute -bottom-3 -right-3 z-20 transition-all duration-500 ${
            focused ? 'scale-100 opacity-100 -rotate-12' : 'scale-0 opacity-0'
          }`}
          aria-hidden="true"
        >
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="14" cy="7" rx="4.5" ry="6" fill="#C8B6FF" transform={`rotate(${a} 14 14)`} />
          ))}
          <circle cx="14" cy="14" r="4" fill="#FFD166" />
        </svg>

        {/* Floating pollen particles on focus */}
        {focused &&
          POLLEN.map((p, idx) => (
            <span
              key={idx}
              aria-hidden="true"
              className="pointer-events-none absolute w-2 h-2 rounded-full z-20"
              style={
                {
                  left: p.x,
                  top: p.y,
                  backgroundColor: p.c,
                  '--px': p.px,
                  '--py': p.py,
                  animation: `pb-pollen-drift 1.8s ease-out ${p.delay} infinite`,
                } as React.CSSProperties
              }
            />
          ))}

        {/* Inner Input Row */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-[14px] bg-[var(--pb-surface-solid)] px-3 sm:px-4 py-2.5">
          <Search className="w-5 h-5 text-forest-700 dark:text-lime-neon shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setFocused(true)}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={PLACEHOLDERS[placeholderIdx]}
            aria-label="Search plants"
            className="flex-1 min-w-[160px] bg-transparent text-sm sm:text-[15px] text-[var(--pb-ink)] placeholder:text-[var(--pb-ink-muted)]/75 focus:outline-none py-1.5"
          />

          {query && (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="p-1.5 rounded-lg text-[var(--pb-ink-muted)] hover:bg-[var(--pb-surface-muted)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-1.5 shrink-0 ml-auto">
            <button
              type="button"
              onClick={handleVoiceSearch}
              aria-label="Voice search"
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                listening
                  ? 'bg-sunset text-forest-950 border-sunset'
                  : 'border-[var(--pb-border)] text-[var(--pb-ink)] hover:border-lime-neon'
              }`}
              title="Voice search"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                showFilters || activeFilterCount > 0
                  ? 'bg-forest-900 text-lime-neon border-forest-900 dark:bg-lavender dark:text-forest-950 dark:border-lavender'
                  : 'border-[var(--pb-border)] text-[var(--pb-ink)] hover:border-forest-700'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>

            <button
              type="button"
              onClick={onSurpriseMe}
              className="px-3.5 py-2 rounded-lg bg-lime-neon text-forest-950 text-xs font-bold flex items-center gap-1.5 hover:brightness-95 active:scale-95 transition-all cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Surprise Me
            </button>
          </div>
        </div>
      </div>

      {voiceNote && (
        <p className="mt-2 text-xs text-center text-[var(--pb-ink-muted)] font-medium">{voiceNote}</p>
      )}

      {/* Instant Suggestion Dropdown */}
      {focused && (
        <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-40 rounded-2xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] shadow-2xl overflow-hidden">
          <div className="px-4 py-2 border-b border-[var(--pb-border)] flex items-center justify-between text-[11px] text-[var(--pb-ink-muted)]">
            <span>{query.trim() ? `Matches for "${query}" (typo-tolerant)` : 'Popular picks'}</span>
            <span>{suggestions.length} shown</span>
          </div>
          {suggestions.length === 0 ? (
            <div className="p-5 text-center text-sm text-[var(--pb-ink-muted)]">
              No plants matched that spelling. Try clearing filters or tapping Surprise Me!
            </div>
          ) : (
            <ul className="divide-y divide-[var(--pb-border)] max-h-[300px] overflow-y-auto">
              {suggestions.map((plant) => (
                <li key={plant.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setFocused(false);
                      onInspectPlant(plant);
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-[var(--pb-surface-muted)]/70 transition-colors text-left cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0">
                      <PlantMedia plant={plant} isNight={isNight} preferPhoto={Boolean(plant.imageUrl)} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[var(--pb-ink)] truncate">{plant.name}</p>
                      <p className="text-xs text-[var(--pb-ink-muted)] truncate">
                        {plant.category} · {plant.sunlight} sun · {plant.petSafe ? 'Pet safe' : 'Keep high from pets'}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-[var(--pb-ink)] tabular-nums shrink-0">
                      {formatINR(plant.price)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Expandable Filter Panel */}
      {showFilters && (
        <div className="mt-3 rounded-2xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 shadow-lg">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pb-ink)] flex justify-between">
              <span>Max Price</span>
              <span className="tabular-nums">{formatINR(filters.maxPrice)}</span>
            </label>
            <input
              type="range"
              min={250}
              max={2500}
              step={50}
              value={filters.maxPrice}
              onChange={(e) => onFiltersChange({ ...filters, maxPrice: Number(e.target.value) })}
              className="w-full accent-forest-900 dark:accent-lime-neon cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pb-ink)] block">Sunlight</label>
            <select
              value={filters.sunlight}
              onChange={(e) =>
                onFiltersChange({ ...filters, sunlight: e.target.value as ShopFilters['sunlight'] })
              }
              className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] text-[var(--pb-ink)] px-2.5 py-2 text-xs"
            >
              <option value="All">Any sunlight</option>
              <option value="Low">Low light</option>
              <option value="Indirect">Indirect bright</option>
              <option value="Bright">Bright room</option>
              <option value="Full Sun">Full sun</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pb-ink)] block">Watering</label>
            <select
              value={filters.watering}
              onChange={(e) =>
                onFiltersChange({ ...filters, watering: e.target.value as ShopFilters['watering'] })
              }
              className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] text-[var(--pb-ink)] px-2.5 py-2 text-xs"
            >
              <option value="All">Any schedule</option>
              <option value="Low">Low (forget-friendly)</option>
              <option value="Moderate">Moderate (weekly)</option>
              <option value="Frequent">Frequent</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[var(--pb-ink)] block">Room Type</label>
            <select
              value={filters.room}
              onChange={(e) =>
                onFiltersChange({ ...filters, room: e.target.value as ShopFilters['room'] })
              }
              className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] text-[var(--pb-ink)] px-2.5 py-2 text-xs"
            >
              <option value="All">Any room</option>
              <option value="Living Room">Living Room</option>
              <option value="Bedroom">Bedroom</option>
              <option value="Desk">Desk</option>
              <option value="Balcony">Balcony</option>
              <option value="Kitchen">Kitchen</option>
            </select>
          </div>

          <div className="flex flex-col justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[var(--pb-ink)] cursor-pointer mt-1">
              <input
                type="checkbox"
                checked={filters.petSafeOnly}
                onChange={(e) => onFiltersChange({ ...filters, petSafeOnly: e.target.checked })}
                className="w-4 h-4 accent-forest-900 dark:accent-lime-neon rounded cursor-pointer"
              />
              Pet-safe plants only
            </label>
            <button
              type="button"
              onClick={() =>
                onFiltersChange({
                  maxPrice: 2500,
                  sunlight: 'All',
                  watering: 'All',
                  petSafeOnly: false,
                  room: 'All',
                })
              }
              className="text-xs font-semibold text-[var(--pb-ink-muted)] hover:text-sunset-deep underline text-left cursor-pointer"
            >
              Reset all filters
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
