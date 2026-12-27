import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Tag } from 'lucide-react';
import { FEATURED_SLIDES, PLANTS } from '../data/plants';
import { Plant, PlantCategory } from '../types';
import { formatINR } from '../utils/storage';
import { PlantMedia } from './BotanicalArt';

interface ParallaxSlidesProps {
  isNight: boolean;
  plants?: Plant[];
  onSelectCategory: (cat: PlantCategory) => void;
  onInspectPlant: (plant: Plant) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>) => void;
}

export const ParallaxSlides: React.FC<ParallaxSlidesProps> = ({
  isNight,
  plants = PLANTS,
  onSelectCategory,
  onInspectPlant,
  onAddToCart,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const slideContentRef = useRef<HTMLDivElement | null>(null);
  const pointerStartX = useRef<number | null>(null);

  const slide = FEATURED_SLIDES[activeIndex];
  const featured = slide.featuredPlantIds
    .map((id) => plants.find((p) => p.id === id))
    .filter((p): p is Plant => Boolean(p));

  const goNext = () => setActiveIndex((i) => (i + 1) % FEATURED_SLIDES.length);
  const goPrev = () =>
    setActiveIndex((i) => (i - 1 + FEATURED_SLIDES.length) % FEATURED_SLIDES.length);

  // Autoplay interval with pause button support
  useEffect(() => {
    if (!isPlaying) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = window.setInterval(goNext, 6000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // GSAP slide transition choreography
  useEffect(() => {
    const el = slideContentRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const ctx = gsap.context(() => {
      const baseFrom: gsap.TweenVars =
        slide.animationStyle === 'tilt'
          ? { opacity: 0, y: 28, rotate: -1.6 }
          : slide.animationStyle === 'zoom'
            ? { opacity: 0, scale: 0.94, y: 18 }
            : slide.animationStyle === 'drift'
              ? { opacity: 0, x: 40 }
              : slide.animationStyle === 'rise'
                ? { opacity: 0, y: 42 }
                : { opacity: 0, y: 22 };

      gsap.fromTo(el.querySelectorAll('.pb-slide-copy'), baseFrom, {
        opacity: 1,
        x: 0,
        y: 0,
        rotate: 0,
        scale: 1,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power3.out',
        clearProps: 'transform',
      });

      gsap.fromTo(
        el.querySelectorAll('.pb-slide-card'),
        { opacity: 0, y: 36, scale: 0.95 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.7,
          stagger: 0.1,
          ease: 'back.out(1.2)',
          clearProps: 'transform',
        },
      );
    }, el);

    return () => ctx.revert();
  }, [activeIndex, slide.animationStyle]);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };
  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const dx = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(dx) > 55) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const bgColor = isNight ? slide.surfaceDark : slide.surfaceLight;
  const txtColor = isNight ? slide.textDark : slide.textLight;

  return (
    <section
      id="slides"
      aria-label="Featured Plant Collections"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className="relative w-full min-h-[82vh] flex flex-col justify-between overflow-hidden transition-colors duration-700 px-4 sm:px-8 lg:px-12 py-12 select-none"
      style={{ backgroundColor: bgColor, color: txtColor }}
    >
      {/* Parallax decorative botanical rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 w-[440px] h-[440px] rounded-full opacity-20 transition-all duration-700"
        style={{ background: slide.accentColor, filter: 'blur(90px)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 bottom-8 w-[340px] h-[340px] rounded-full opacity-15 transition-all duration-700"
        style={{ background: slide.accentColor, filter: 'blur(80px)' }}
      />

      {/* Top Slide Bar */}
      <div className="relative z-10 mx-auto w-full max-w-[1380px] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs font-medium opacity-85">
          <span className="pb-font-pixel text-[10px]" style={{ color: slide.accentColor }}>
            0{activeIndex + 1} / 0{FEATURED_SLIDES.length}
          </span>
          <span aria-hidden="true">·</span>
          <span>Swipe or use arrows to browse collections</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-current/25 text-xs font-semibold hover:opacity-80 cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause' : 'Autoplay'}
          </button>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="p-2 rounded-lg border border-current/25 hover:opacity-80 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="p-2 rounded-lg border border-current/25 hover:opacity-80 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Slide Grid */}
      <div
        ref={slideContentRef}
        className="relative z-10 mx-auto w-full max-w-[1380px] my-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center"
      >
        <div className="lg:col-span-5 space-y-5">
          <p className="pb-slide-copy text-sm font-semibold opacity-90 text-inherit">{slide.tagline}</p>

          <h2 className="pb-slide-copy pb-font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-extrabold leading-[1.0] tracking-tight [text-wrap:balance] text-inherit">
            {slide.title}
          </h2>

          <p className="pb-slide-copy text-[15px] sm:text-base leading-relaxed opacity-85 max-w-[44ch] text-inherit">
            {slide.description}
          </p>

          {slide.offerCode && (
            <div className="pb-slide-copy inline-flex items-center gap-2 text-xs font-bold py-1.5 px-3 rounded-lg border border-current/25">
              <Tag className="w-3.5 h-3.5" style={{ color: slide.accentColor }} />
              <span>Coupon code: {slide.offerCode}</span>
            </div>
          )}

          <div className="pb-slide-copy pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectCategory(slide.category)}
              className="px-6 py-3 rounded-xl font-bold text-sm flex items-center gap-2 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
              style={{
                backgroundColor: slide.accentColor,
                color: '#112D21',
              }}
            >
              Shop {slide.title}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Featured 3 plants in the slide */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4 items-stretch">
          {featured.map((plant) => (
            <article
              key={plant.id}
              className="pb-slide-card group rounded-2xl overflow-hidden border border-current/15 bg-black/10 flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1.5"
            >
              <button
                type="button"
                onClick={() => onInspectPlant(plant)}
                className="relative aspect-[4/3] w-full overflow-hidden cursor-pointer block"
              >
                <PlantMedia
                  plant={plant}
                  isNight={isNight}
                  preferPhoto={Boolean(plant.imageUrl)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </button>
              <div className="p-3.5 flex flex-col gap-2 flex-1 justify-between">
                <div>
                  <button
                    type="button"
                    onClick={() => onInspectPlant(plant)}
                    className="text-left font-bold text-sm leading-snug hover:underline cursor-pointer block"
                  >
                    {plant.name}
                  </button>
                  <p className="text-xs opacity-80 mt-0.5 tabular-nums text-inherit">
                    {formatINR(plant.price)}
                    {plant.discountPct > 0 ? ` · ${plant.discountPct}% off` : ` · ${plant.sunlight} sun`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => onAddToCart(plant, e)}
                  disabled={plant.stock <= 0}
                  className="w-full py-2 rounded-lg text-xs font-bold cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: slide.accentColor, color: '#112D21' }}
                >
                  {plant.stock <= 0 ? 'Out of Stock' : 'Add to Cart'}
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      {/* Bottom 9-Slide Category Selector Strip */}
      <div className="relative z-10 mx-auto w-full max-w-[1380px] flex items-center gap-2 overflow-x-auto pb-no-scrollbar pt-4 border-t border-current/15">
        {FEATURED_SLIDES.map((s, idx) => {
          const active = idx === activeIndex;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer border ${
                active
                  ? 'border-transparent shadow-md'
                  : 'border-current/15 opacity-75 hover:opacity-100'
              }`}
              style={
                active
                  ? { backgroundColor: s.accentColor, color: '#112D21' }
                  : undefined
              }
            >
              {idx + 1}. {s.title}
            </button>
          );
        })}
      </div>
    </section>
  );
};
