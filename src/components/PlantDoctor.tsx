import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, ImagePlus, ShieldCheck, Stethoscope, X } from 'lucide-react';
import { DIAGNOSIS_DB } from '../data/plantDoctorDb';
import { PLANTS } from '../data/plants';
import { DiagnosisEntry, Plant } from '../types';
import { formatINR } from '../utils/storage';
import { PlantMedia } from './BotanicalArt';

interface PlantDoctorProps {
  isNight: boolean;
  onInspectPlant: (plant: Plant) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>) => void;
}

const PlantDoctorMascot: React.FC<{ mood: 'idle' | 'happy' | 'alert' }> = ({ mood }) => (
  <div className="animate-doctor-bob shrink-0">
    <svg width="118" height="126" viewBox="0 0 120 128" aria-hidden="true">
      {/* Soft glow behind sprout */}
      <circle cx="60" cy="48" r="38" fill={mood === 'alert' ? '#FF7FA8' : '#C6FF3D'} opacity="0.22" />
      {/* Sprout ears / leaves */}
      <path d="M58 58 C38 42 26 18 44 12 C56 10 60 36 58 58 Z" fill="#4BA356" />
      <path d="M62 58 C82 42 94 18 76 12 C64 10 60 36 62 58 Z" fill="#C6FF3D" />
      {/* Head / Pot rim */}
      <rect x="26" y="54" width="68" height="16" rx="8" fill="#C8B6FF" />
      <path d="M30 68 H90 L82 114 C81 118 77 120 72 120 H48 C43 120 39 118 38 114 Z" fill="#F7F3EA" stroke="#112D21" strokeWidth="2.5" />
      {/* Round retro glasses */}
      <circle cx="48" cy="84" r="9" fill="#FFFFFF" stroke="#112D21" strokeWidth="2.8" />
      <circle cx="72" cy="84" r="9" fill="#FFFFFF" stroke="#112D21" strokeWidth="2.8" />
      <line x1="57" y1="84" x2="63" y2="84" stroke="#112D21" strokeWidth="2.8" />
      <circle cx="49" cy="84" r="3.2" fill="#112D21" />
      <circle cx="71" cy="84" r="3.2" fill="#112D21" />
      {/* Cute rosy cheeks */}
      <ellipse cx="38" cy="95" rx="4.5" ry="2.6" fill="#FF7FA8" opacity="0.65" />
      <ellipse cx="82" cy="95" rx="4.5" ry="2.6" fill="#FF7FA8" opacity="0.65" />
      {/* Smile */}
      {mood === 'alert' ? (
        <path d="M54 99 Q60 95 66 99" stroke="#112D21" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      ) : (
        <path d="M52 96 Q60 104 68 96" stroke="#112D21" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      )}
      {/* Tiny stethoscope */}
      <path d="M40 107 C40 120 80 120 80 107" stroke="#245741" strokeWidth="3" fill="none" />
      <circle cx="60" cy="116" r="5" fill="#C6FF3D" stroke="#112D21" strokeWidth="2" />
    </svg>
  </div>
);

export const PlantDoctor: React.FC<PlantDoctorProps> = ({
  isNight,
  onInspectPlant,
  onAddToCart,
}) => {
  const [inputText, setInputText] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoName, setPhotoName] = useState<string>('');
  const [activeDiagnosis, setActiveDiagnosis] = useState<DiagnosisEntry>(DIAGNOSIS_DB[0]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const diagnoseFromText = (raw: string) => {
    const q = raw.toLowerCase().trim();
    if (!q) return;

    let bestMatch: DiagnosisEntry | null = null;
    let bestHits = 0;

    for (const entry of DIAGNOSIS_DB) {
      let hits = 0;
      for (const kw of entry.keywords) {
        if (q.includes(kw)) hits += kw.includes(' ') ? 3 : 2;
      }
      if (hits > bestHits) {
        bestHits = hits;
        bestMatch = entry;
      }
    }

    if (bestMatch) {
      setActiveDiagnosis(bestMatch);
      setSearchNotice(`Matched "${bestMatch.chipLabel}" from our built-in plant care database.`);
    } else {
      setActiveDiagnosis(DIAGNOSIS_DB[0]);
      setSearchNotice(
        'No exact keyword match yet — showing Yellow Leaves first. Tap a symptom chip below for the closest match!',
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() && !photoPreview) return;
    diagnoseFromText(inputText || photoName);
  };

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setUploadError(null);
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('Please upload a JPG, PNG, or WebP photo only.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setUploadError('Photo is too large. Please choose an image under 5 MB.');
      return;
    }
    setPhotoName(file.name.slice(0, 100));
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadError('Could not read that image file. Please try another photo.');
    };
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreview(reader.result);
        setSearchNotice('Photo attached locally for your visual reference — pick the matching symptom chip below.');
      }
    };
    reader.readAsDataURL(file);
  };

  const recommendedPlants = activeDiagnosis.recommendedPlantIds
    .map((id) => PLANTS.find((p) => p.id === id))
    .filter((p): p is Plant => Boolean(p));

  return (
    <section id="doctor" className="py-20 px-4 sm:px-6 lg:px-10 bg-[var(--pb-surface-muted)]/45">
      <div className="mx-auto max-w-[1280px] space-y-8">
        {/* Header with mascot */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <p className="pb-font-pixel text-[10px] tracking-widest text-forest-700 dark:text-lime-neon">
              DR. SPROUT · DIAGNOSTIC DESK
            </p>
            <h2 className="pb-font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
              Describe your plant problem
            </h2>
            <p className="text-sm sm:text-[15px] text-[var(--pb-ink-muted)]">
              Type a symptom like “my leaves are turning yellow”, attach a reference photo, or tap a quick symptom chip below. General guidance only—powered by our built-in sample database.
            </p>
          </div>
          <PlantDoctorMascot mood={activeDiagnosis.severity === 'Urgent' ? 'alert' : 'happy'} />
        </div>

        {/* Input Bar & Photo Upload */}
        <div className="rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-5 sm:p-6 shadow-lg space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col md:flex-row gap-3">
            <div className="flex-1 flex items-center gap-3 rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] px-4 py-3">
              <Stethoscope className="w-5 h-5 text-forest-700 dark:text-lime-neon shrink-0" />
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder='e.g. "my leaves are turning yellow" or "tiny white cotton bugs"'
                aria-label="Describe your plant problem"
                className="flex-1 bg-transparent text-sm text-[var(--pb-ink)] placeholder:text-[var(--pb-ink-muted)] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label className="px-4 py-3 rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-xs font-semibold flex items-center gap-2 hover:border-lavender cursor-pointer whitespace-nowrap">
                <ImagePlus className="w-4 h-4 text-lavender-deep dark:text-lavender" />
                Upload Photo
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              <button
                type="submit"
                className="px-6 py-3 rounded-2xl bg-lime-neon text-forest-950 text-sm font-bold hover:brightness-95 active:scale-95 cursor-pointer whitespace-nowrap"
              >
                Check Symptoms
              </button>
            </div>
          </form>

          {photoPreview && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--pb-bg)] border border-[var(--pb-border)] w-fit">
              <img src={photoPreview} alt="Uploaded leaf reference" width={56} height={56} className="w-14 h-14 object-cover rounded-lg" />
              <div className="text-xs pr-2">
                <p className="font-bold truncate max-w-[180px]">{photoName}</p>
                <p className="text-[var(--pb-ink-muted)]">Stored locally in your browser</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPhotoPreview(null);
                  setPhotoName('');
                }}
                aria-label="Remove uploaded photo"
                className="p-1.5 rounded-lg hover:bg-[var(--pb-surface-muted)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Quick Symptom Chips */}
          <div className="flex flex-wrap gap-2 pt-1">
            {DIAGNOSIS_DB.map((entry) => {
              const active = activeDiagnosis.id === entry.id;
              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    setActiveDiagnosis(entry);
                    setInputText(entry.chipLabel);
                    setSearchNotice(null);
                  }}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-forest-900 text-lime-neon border-forest-900 dark:bg-lime-neon dark:text-forest-950 dark:border-lime-neon'
                      : 'border-[var(--pb-border)] bg-[var(--pb-bg)] text-[var(--pb-ink)] hover:border-lime-neon'
                  }`}
                >
                  {entry.chipLabel}
                </button>
              );
            })}
          </div>

          {uploadError && (
            <p role="alert" className="text-xs font-semibold text-sunset-deep dark:text-sunset">
              {uploadError}
            </p>
          )}

          {searchNotice && (
            <p className="text-xs font-medium text-forest-700 dark:text-lime-neon">{searchNotice}</p>
          )}
        </div>

        {/* Diagnosis Result Card */}
        <div className="rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 shadow-lg">
          <div className="lg:col-span-8 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pb-border)] pb-4">
              <div>
                <p className="text-xs font-semibold text-[var(--pb-ink-muted)]">
                  General guidance · Severity: <span className={activeDiagnosis.severity === 'Urgent' ? 'text-sunset-deep dark:text-sunset font-bold' : 'text-forest-700 dark:text-lime-neon font-bold'}>{activeDiagnosis.severity}</span>
                </p>
                <h3 className="pb-font-display text-2xl sm:text-3xl font-extrabold mt-0.5">
                  {activeDiagnosis.label}
                </h3>
              </div>
              <div className="rounded-xl bg-[var(--pb-surface-muted)]/75 px-3.5 py-2 text-xs italic text-[var(--pb-ink)] max-w-xs">
                “{activeDiagnosis.doctorQuote}” — Dr. Sprout
              </div>
            </div>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[var(--pb-ink-muted)]">
              {activeDiagnosis.summary}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2.5">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-sunset" />
                  Likely causes
                </h4>
                <ul className="space-y-2 text-xs sm:text-sm text-[var(--pb-ink-muted)]">
                  {activeDiagnosis.causes.map((c, i) => (
                    <li key={i} className="leading-relaxed">
                      • {c}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                <h4 className="text-sm font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-forest-700 dark:text-lime-neon" />
                  Step-by-step remedies
                </h4>
                <ol className="space-y-2 text-xs sm:text-sm text-[var(--pb-ink-muted)]">
                  {activeDiagnosis.remedies.map((rem, i) => (
                    <li key={i} className="leading-relaxed">
                      <strong className="text-[var(--pb-ink)]">{i + 1}.</strong> {rem}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="rounded-2xl bg-[var(--pb-bg)] border border-[var(--pb-border)] p-4 space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-lavender-deep dark:text-lavender" />
                Prevention tips
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[var(--pb-ink-muted)]">
                {activeDiagnosis.prevention.map((tip, i) => (
                  <p key={i} className="leading-relaxed">
                    {tip}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* Resilient Alternatives / Disclaimer Column */}
          <div className="lg:col-span-4 space-y-4">
            <p className="text-xs font-bold text-[var(--pb-ink)]">Hardy buddies that bounce back fast</p>
            <div className="space-y-3">
              {recommendedPlants.map((plant) => (
                <div
                  key={plant.id}
                  className="flex items-center gap-3 p-3 rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-bg)]"
                >
                  <button
                    type="button"
                    onClick={() => onInspectPlant(plant)}
                    className="w-14 h-14 rounded-xl overflow-hidden shrink-0 cursor-pointer"
                  >
                    <PlantMedia plant={plant} isNight={isNight} preferPhoto={Boolean(plant.imageUrl)} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onInspectPlant(plant)}
                      className="text-left text-xs font-bold truncate block w-full hover:underline cursor-pointer"
                    >
                      {plant.name}
                    </button>
                    <p className="text-[11px] text-[var(--pb-ink-muted)] tabular-nums">
                      {formatINR(plant.price)} · {plant.difficulty}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => onAddToCart(plant, e)}
                    className="px-2.5 py-1.5 rounded-lg bg-lime-neon text-forest-950 text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    Add
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-[var(--pb-border)] p-3.5 text-[11px] leading-relaxed text-[var(--pb-ink-muted)]">
              <strong>Note:</strong> Results come from Planet Bloom&apos;s built-in sample plant database and represent general home-gardening guidance, not a guaranteed diagnosis.
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
