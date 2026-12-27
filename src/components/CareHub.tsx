import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Droplets,
  FlaskConical,
  Layers,
  Plus,
  RotateCcw,
  Sprout,
  Sun,
  Thermometer,
  Trash2,
} from 'lucide-react';
import { PLANTS } from '../data/plants';
import { QUIZ_QUESTIONS } from '../data/plantDoctorDb';
import { CareReminder, GardenPlant, Plant, RoomType } from '../types';
import { daysSince, formatINR } from '../utils/storage';
import { PlantMedia } from './BotanicalArt';

interface CareHubProps {
  isNight: boolean;
  garden: GardenPlant[];
  reminders: CareReminder[];
  onAddGardenPlant: (plant: Plant, room: RoomType) => void;
  onWaterGardenPlant: (gardenId: string) => void;
  onRemoveGardenPlant: (gardenId: string) => void;
  onToggleReminder: (reminderId: string) => void;
  onCycleReminder?: (reminderId: string) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>) => void;
  onInspectPlant: (plant: Plant) => void;
  onCelebrate: (x: number, y: number) => void;
  isCloudSignedIn?: boolean;
}

const CARE_PILLARS = [
  {
    key: 'water',
    title: 'Water',
    icon: Droplets,
    color: '#7DD3FC',
    rule: 'Finger test beats strict alarms.',
    tips: [
      'Check the top 2 inches of soil before every drink—cool and damp means wait.',
      'Morning watering helps leaves absorb hydration before afternoon warmth.',
      'Empty saucer water after 10 minutes to prevent root suffocation.',
    ],
  },
  {
    key: 'sunlight',
    title: 'Sunlight',
    icon: Sun,
    color: '#FDE047',
    rule: 'Read the shadow on your wall.',
    tips: [
      'Bright indirect = crisp-edged shadow near an east window with sheer curtains.',
      'Low-light tolerant (Snake, ZZ, Pothos) still needs a glimpse of daylight sky.',
      'Rotate pots a quarter-turn weekly so stems grow upright instead of leaning.',
    ],
  },
  {
    key: 'soil',
    title: 'Soil',
    icon: Layers,
    color: '#D6B892',
    rule: 'Roots breathe air as much as water.',
    tips: [
      'Tropical foliage loves airy mixes: cocopeat + perlite + orchid bark.',
      'Succulents & cacti demand fast-draining gritty sand/pumice blends.',
      'Refresh the top inch with fresh worm castings every 4–6 months.',
    ],
  },
  {
    key: 'fertiliser',
    title: 'Fertiliser',
    icon: FlaskConical,
    color: '#C6FF3D',
    rule: 'Feed lightly when new leaves show.',
    tips: [
      'Use half-strength liquid seaweed or organic NPK every 3–4 weeks in spring/monsoon.',
      'Never feed a bone-dry or stressed plant—water first to avoid root burn.',
      'Pause feeding during cool winter rest when growth slows naturally.',
    ],
  },
  {
    key: 'temp',
    title: 'Temperature',
    icon: Thermometer,
    color: '#FF7FA8',
    rule: 'If you feel cozy, they do too.',
    tips: [
      'Most tropicals shine between 18°C and 30°C—just like living rooms.',
      'Keep delicate fronds out of direct AC blasts and afternoon hot window glass.',
      'Cluster leafy plants together during dry summers to share gentle humidity.',
    ],
  },
];

export const CareHub: React.FC<CareHubProps> = ({
  isNight,
  garden,
  reminders,
  onAddGardenPlant,
  onWaterGardenPlant,
  onRemoveGardenPlant,
  onToggleReminder,
  onCycleReminder,
  onAddToCart,
  onInspectPlant,
  onCelebrate,
  isCloudSignedIn = false,
}) => {
  const [activePillar, setActivePillar] = useState(CARE_PILLARS[0].key);
  const [selectedAddId, setSelectedAddId] = useState(PLANTS[0].id);
  const [selectedRoom, setSelectedRoom] = useState<RoomType>('Living Room');

  // Quiz state
  const [quizStep, setQuizStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const quizDone = quizStep >= QUIZ_QUESTIONS.length;

  const pillar = CARE_PILLARS.find((p) => p.key === activePillar) ?? CARE_PILLARS[0];

  const recommendations = useMemo(() => {
    if (!quizDone) return [];
    return PLANTS.map((p) => {
      let score = 50;
      if (answers.light === p.sunlight || (answers.light === 'Indirect' && p.sunlight === 'Bright')) score += 22;
      if (answers.care === p.watering) score += 20;
      if (answers.pets === 'yes') score += p.petSafe ? 25 : -45;
      if (answers.vibe === 'bloom' && (p.hasFlowers || p.category === 'Medicinal Herbs')) score += 16;
      if (answers.vibe === 'cute' && (p.category === 'Succulents' || p.roomTypes.includes('Desk'))) score += 16;
      if (answers.vibe === 'jungle' && (p.category === 'Indoor Jungle' || p.category === 'Trending Plants')) score += 16;
      return { plant: p, score: Math.min(99, Math.max(40, score)) };
    })
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [quizDone, answers]);

  const handleAnswer = (qId: string, val: string, e: React.MouseEvent<HTMLButtonElement>) => {
    const next = { ...answers, [qId]: val };
    setAnswers(next);
    const nextStep = quizStep + 1;
    setQuizStep(nextStep);
    if (nextStep >= QUIZ_QUESTIONS.length) {
      const rect = e.currentTarget.getBoundingClientRect();
      onCelebrate(rect.left + rect.width / 2, rect.top);
    }
  };

  return (
    <section id="care" className="py-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-12">
        {/* Heading */}
        <div className="max-w-2xl space-y-2.5">
          <p className="pb-font-pixel text-[10px] tracking-widest text-forest-700 dark:text-lime-neon">
            CARE HUB & TRACKER
          </p>
          <h2 className="pb-font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
            Keep every leaf glossy and drama-free
          </h2>
          <p className="text-sm sm:text-[15px] text-[var(--pb-ink-muted)]">
            Explore the five care essentials, log your own plant shelf with watering reminders, or take our 4-question lifestyle match quiz.
          </p>
        </div>

        {/* 5 Care Pillar Cards */}
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {CARE_PILLARS.map((item) => {
              const Icon = item.icon;
              const active = item.key === activePillar;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActivePillar(item.key)}
                  className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-forest-900 text-cream border-forest-900 dark:bg-lime-neon dark:text-forest-950 dark:border-lime-neon -translate-y-0.5 shadow-lg'
                      : 'bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] border-[var(--pb-border)] hover:border-lime-neon'
                  }`}
                >
                  <Icon
                    className="w-5 h-5 mb-2"
                    style={{ color: active ? undefined : item.color }}
                  />
                  <p className="pb-font-display font-bold text-base text-inherit">{item.title}</p>
                  <p className={`text-[11px] mt-0.5 ${active ? 'opacity-85 text-inherit' : 'text-[var(--pb-ink-muted)]'}`}>
                    {item.rule}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-5 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {pillar.tips.map((tip, i) => (
              <div key={i} className="space-y-1">
                <p className="pb-font-pixel text-[9px] text-forest-700 dark:text-lime-neon">
                  TIP 0{i + 1}
                </p>
                <p className="text-sm text-[var(--pb-ink)] leading-relaxed">{tip}</p>
              </div>
            ))}
          </div>
        </div>

        {/* My Garden Tracker + Watering Reminders */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h3 className="pb-font-display text-2xl font-extrabold flex items-center gap-2">
                  <Sprout className="w-5 h-5 text-forest-700 dark:text-lime-neon" />
                  My Garden Tracker ({garden.length})
                </h3>
                <p className="text-xs text-[var(--pb-ink-muted)] mt-0.5">
                  {isCloudSignedIn
                    ? 'Synced to your Planet Bloom cloud account.'
                    : 'Saved locally on this device — sign in to sync across devices.'}{' '}
                  Tap Watered to reset each countdown.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedAddId}
                  onChange={(e) => setSelectedAddId(e.target.value)}
                  aria-label="Pick plant to track"
                  className="rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] px-2.5 py-2 text-xs max-w-[180px]"
                >
                  {PLANTS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedRoom}
                  onChange={(e) => setSelectedRoom(e.target.value as RoomType)}
                  aria-label="Pick room"
                  className="rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] px-2.5 py-2 text-xs"
                >
                  <option>Living Room</option>
                  <option>Bedroom</option>
                  <option>Desk</option>
                  <option>Balcony</option>
                  <option>Kitchen</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const p = PLANTS.find((x) => x.id === selectedAddId);
                    if (p) onAddGardenPlant(p, selectedRoom);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-lime-neon text-forest-950 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Track
                </button>
              </div>
            </div>

            {garden.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--pb-border)] p-8 text-center text-sm text-[var(--pb-ink-muted)]">
                Your shelf is ready — pick a plant above to start tracking watering streaks!
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {garden.map((entry) => {
                  const plant = PLANTS.find((p) => p.id === entry.plantId) ?? PLANTS[0];
                  const elapsed = daysSince(entry.lastWateredAt);
                  const remaining = entry.waterEveryDays - elapsed;
                  const due = remaining <= 0;
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] p-3.5 flex gap-3 items-center"
                    >
                      <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                        <PlantMedia plant={plant} isNight={isNight} preferPhoto={Boolean(plant.imageUrl)} />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">{entry.nickname}</p>
                            <p className="text-[11px] text-[var(--pb-ink-muted)]">
                              {entry.room} · Every {entry.waterEveryDays}d
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveGardenPlant(entry.id)}
                            aria-label={`Remove ${entry.nickname}`}
                            className="text-[var(--pb-ink-muted)] hover:text-sunset-deep cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <span
                            className={`text-[11px] font-semibold tabular-nums ${
                              due ? 'text-sunset-deep dark:text-sunset' : 'text-forest-700 dark:text-lime-neon'
                            }`}
                          >
                            {due ? 'Ready for a drink' : `Next drink in ${remaining}d`}
                          </span>
                          <button
                            type="button"
                            onClick={() => onWaterGardenPlant(entry.id)}
                            className="px-2.5 py-1 rounded-lg bg-forest-900 text-lime-neon dark:bg-lime-neon dark:text-forest-950 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Droplets className="w-3 h-3" />
                            Watered
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Watering Reminders Checklist */}
          <div className="lg:col-span-4 rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-5 sm:p-6 space-y-4">
            <h3 className="pb-font-display text-xl font-extrabold flex items-center gap-2">
              <Bell className="w-5 h-5 text-sunset" />
              Care Reminders
            </h3>
            <div className="space-y-2.5">
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  className={`w-full p-3 rounded-xl border flex items-center gap-2 transition-all ${
                    rem.done
                      ? 'border-[var(--pb-border)] bg-[var(--pb-bg)]/80'
                      : 'border-[var(--pb-border)] bg-[var(--pb-bg)] hover:border-lime-neon'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleReminder(rem.id)}
                    className={`flex-1 min-w-0 text-left flex items-center gap-3 cursor-pointer ${
                      rem.done ? 'opacity-65' : ''
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                        rem.done
                          ? 'bg-lime-neon border-lime-neon text-forest-950'
                          : 'border-[var(--pb-ink-muted)]'
                      }`}
                    >
                      {rem.done && <Check className="w-3.5 h-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-xs font-bold truncate ${rem.done ? 'line-through' : ''}`}>
                        {rem.type}: {rem.plantName}
                      </p>
                      <p className="text-[11px] text-[var(--pb-ink-muted)]">{rem.dueLabel}</p>
                    </div>
                  </button>
                  {rem.done && onCycleReminder && (
                    <button
                      type="button"
                      onClick={() => onCycleReminder(rem.id)}
                      title="Schedule next cycle"
                      className="px-2 py-1 rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[10px] font-bold text-forest-700 dark:text-lime-neon hover:border-lime-neon cursor-pointer whitespace-nowrap flex items-center gap-1 shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Next
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Lifestyle Plant Match Quiz */}
        <div className="rounded-3xl border border-[var(--pb-border)] bg-gradient-to-br from-[#112D21] via-[#193E2E] to-[#262041] text-cream p-6 sm:p-8 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <p className="pb-font-pixel text-[10px] text-lime-neon mb-1">
                LIFESTYLE MATCH QUIZ
              </p>
              <h3 className="pb-font-display text-2xl sm:text-3xl font-extrabold text-cream">
                Meet your botanical soulmate in 4 clicks
              </h3>
            </div>
            {(quizStep > 0 || quizDone) && (
              <button
                type="button"
                onClick={() => {
                  setQuizStep(0);
                  setAnswers({});
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/25 text-xs font-semibold hover:border-lime-neon cursor-pointer text-cream"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retake Quiz
              </button>
            )}
          </div>

          {!quizDone ? (
            <div className="space-y-4">
              <p className="text-xs text-lavender font-semibold">
                Question {quizStep + 1} of {QUIZ_QUESTIONS.length}
              </p>
              <h4 className="pb-font-display text-xl sm:text-2xl font-bold text-cream">
                {QUIZ_QUESTIONS[quizStep].question}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                {QUIZ_QUESTIONS[quizStep].options.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={(e) => handleAnswer(QUIZ_QUESTIONS[quizStep].id, opt.value, e)}
                    className="p-4 rounded-2xl bg-white/10 border border-white/15 hover:border-lime-neon hover:bg-white/15 text-left transition-all cursor-pointer"
                  >
                    <p className="font-bold text-sm text-cream">{opt.label}</p>
                    <p className="text-xs text-cream/75 mt-1">{opt.hint}</p>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-lime-neon font-semibold">
                Your top 3 matches based on light, watering habits & room vibe:
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {recommendations.map(({ plant, score }) => (
                  <div
                    key={plant.id}
                    className="rounded-2xl bg-white/10 border border-white/15 overflow-hidden flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onInspectPlant(plant)}
                      className="aspect-[4/3] w-full overflow-hidden cursor-pointer"
                    >
                      <PlantMedia plant={plant} isNight={isNight} preferPhoto={Boolean(plant.imageUrl)} />
                    </button>
                    <div className="p-4 flex flex-col flex-1 gap-2 justify-between">
                      <div>
                        <p className="text-[11px] text-lime-neon font-bold tabular-nums">{score}% lifestyle match</p>
                        <p className="pb-font-display font-bold text-base text-cream">{plant.name}</p>
                        <p className="text-xs text-cream/80 tabular-nums">
                          {formatINR(plant.price)} · {plant.sunlight} sun · {plant.petSafe ? 'Pet safe' : 'Elevated shelf'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => onAddToCart(plant, e)}
                        className="w-full py-2 rounded-lg bg-lime-neon text-forest-950 text-xs font-bold cursor-pointer"
                      >
                        Add to Cart
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
