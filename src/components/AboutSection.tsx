import React from 'react';
import { ArrowRight, ExternalLink, MapPin, Sprout, Sun, Trees } from 'lucide-react';

interface AboutSectionProps {
  onExploreShop: () => void;
  onJumpToSupport: () => void;
}

export const AboutSection: React.FC<AboutSectionProps> = ({
  onExploreShop,
  onJumpToSupport,
}) => {
  return (
    <section id="about" className="py-20 px-4 sm:px-6 lg:px-10 bg-[var(--pb-surface-muted)]/40">
      <div className="mx-auto max-w-[1280px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Founder Visual Card */}
          <div className="lg:col-span-5">
            <div className="relative rounded-3xl overflow-hidden border border-[var(--pb-border)] bg-gradient-to-br from-[#112D21] via-[#1C4734] to-[#2B2145] p-8 sm:p-10 text-cream shadow-2xl">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full bg-lime-neon/20 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 -left-10 w-44 h-44 rounded-full bg-sunset/25 blur-3xl"
              />

              <div className="relative z-10 flex flex-col items-center text-center gap-5">
                {/* Bespoke illustrated botanical emblem for founder Sohan Jana */}
                <div className="w-36 h-36 rounded-full border-2 border-lime-neon/60 bg-forest-950/60 flex items-center justify-center shadow-xl">
                  <svg width="110" height="110" viewBox="0 0 110 110" aria-hidden="true">
                    {/* Sun halo */}
                    <circle cx="55" cy="40" r="24" fill="#C6FF3D" opacity="0.22" />
                    {/* Coconut palm fronds silhouette */}
                    <path d="M55 48 C34 26 16 32 10 52 C28 40 42 40 55 48 Z" fill="#C6FF3D" />
                    <path d="M55 48 C76 26 94 32 100 52 C82 40 68 40 55 48 Z" fill="#4BA356" />
                    <path d="M55 46 C40 20 26 16 18 28 C34 26 44 34 55 46 Z" fill="#FF7FA8" opacity="0.92" />
                    <path d="M55 46 C70 20 84 16 92 28 C76 26 66 34 55 46 Z" fill="#C8B6FF" opacity="0.9" />
                    {/* Palm trunk + Monogram */}
                    <path d="M55 48 L55 80" stroke="#D6B892" strokeWidth="7" strokeLinecap="round" />
                    <ellipse cx="55" cy="84" rx="28" ry="8" fill="#1E4B38" />
                    <text
                      x="55"
                      y="98"
                      textAnchor="middle"
                      fill="#F7F3EA"
                      fontSize="13"
                      fontWeight="700"
                      letterSpacing="2"
                      fontFamily="Bricolage Grotesque, sans-serif"
                    >
                      SJ
                    </text>
                  </svg>
                </div>

                <div className="space-y-1">
                  <p className="pb-font-pixel text-[10px] tracking-widest text-lime-neon">
                    FOUNDER · PLANET BLOOM
                  </p>
                  <h3 className="pb-font-display text-3xl font-extrabold tracking-tight text-cream">
                    Sohan Jana
                  </h3>
                  <p className="text-xs text-cream/80 flex items-center justify-center gap-1.5 pt-1">
                    <MapPin className="w-3.5 h-3.5 text-sunset" />
                    QQQP+78F Raghurampur, West Bengal
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Story Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-2.5">
              <p className="pb-font-pixel text-[10px] tracking-widest text-forest-700 dark:text-lime-neon">
                OUR STORY
              </p>
              <h2 className="pb-font-display text-[clamp(2rem,4vw,3.15rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
                Rooted in Raghurampur, grown for every home in India
              </h2>
            </div>

            <div className="space-y-4 text-[15px] leading-relaxed text-[var(--pb-ink-muted)] max-w-[62ch]">
              <p>
                <strong className="text-[var(--pb-ink)]">Planet Bloom</strong> was founded by{' '}
                <strong className="text-[var(--pb-ink)]">Sohan Jana</strong> with a simple dream:
                to bring the joy of West Bengal&apos;s lush home orchards together with the playful
                world of modern indoor plants.
              </p>
              <p>
                From traditional <strong className="text-[var(--pb-ink)]">Supari</strong>,{' '}
                <strong className="text-[var(--pb-ink)]">Assam Supari</strong>,{' '}
                <strong className="text-[var(--pb-ink)]">Govardhan &amp; Tropical Coconut</strong>{' '}
                palms, grafted <strong className="text-[var(--pb-ink)]">Mango</strong> and{' '}
                <strong className="text-[var(--pb-ink)]">Lemon</strong> saplings, to desk-friendly
                succulents and air-purifying monstera—every plant is nurtured with honest soil care
                and packed with damp moss for safe travel.
              </p>
            </div>

            {/* 3 crisp pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[var(--pb-border)]">
              <div className="space-y-1">
                <Trees className="w-5 h-5 text-forest-700 dark:text-lime-neon mb-1" />
                <p className="font-bold text-sm text-[var(--pb-ink)]">Orchard &amp; Palms</p>
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Hardy Supari, Coconut, Mango &amp; Lemon saplings raised for Indian climates.
                </p>
              </div>
              <div className="space-y-1">
                <Sun className="w-5 h-5 text-sunset mb-1" />
                <p className="font-bold text-sm text-[var(--pb-ink)]">Hands-On Learning</p>
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Test watering, sunlight, and neem sprays safely inside our 3D simulator.
                </p>
              </div>
              <div className="space-y-1">
                <Sprout className="w-5 h-5 text-lavender-deep dark:text-lavender mb-1" />
                <p className="font-bold text-sm text-[var(--pb-ink)]">Honest Guidance</p>
                <p className="text-xs text-[var(--pb-ink-muted)]">
                  Practical care checklists built directly from real home-garden routines.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onExploreShop}
                className="px-6 py-3 rounded-xl bg-lime-neon text-forest-950 font-bold text-sm flex items-center gap-2 hover:brightness-95 cursor-pointer whitespace-nowrap"
              >
                Explore Nursery
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onJumpToSupport}
                className="px-5 py-3 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] font-semibold text-sm hover:border-lime-neon cursor-pointer whitespace-nowrap"
              >
                Contact Sohan&apos;s Nursery
              </button>
              <a
                href="https://plant-bloom.sohanjana2013.workers.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] font-semibold text-sm inline-flex items-center gap-2 hover:border-lime-neon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-neon whitespace-nowrap"
              >
                Visit Live Site
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
