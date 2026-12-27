import React, { useMemo, useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { EmptyState } from '@astryxdesign/core/EmptyState';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { Heart, Megaphone, Plus, ShoppingBag, Star } from 'lucide-react';
import { Plant, PlantCategory, StoreBanner } from '../types';
import { formatINR } from '../utils/storage';
import { searchPlantsFuzzy } from '../utils/search';
import { PlantMedia } from './BotanicalArt';
import { MagicalSearchBar, ShopFilters } from './MagicalSearchBar';

const CATEGORIES: ('All' | PlantCategory)[] = [
  'All',
  'Orchard & Palms',
  'Trending Plants',
  'Rare & Exotic',
  'Indoor Jungle',
  'Air Purifiers',
  'Medicinal Herbs',
  'Succulents',
  'Flowering Plants',
  'Seasonal Offers',
];

type SortMode = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'stock';

interface TiltCardProps {
  plant: Plant;
  isNight: boolean;
  wishlisted: boolean;
  onToggleWishlist: (id: string) => void;
  onInspect: (plant: Plant) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>) => void;
}

const ProductTiltCard: React.FC<TiltCardProps> = ({
  plant,
  isNight,
  wishlisted,
  onToggleWishlist,
  onInspect,
  onAddToCart,
}) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [blooming, setBlooming] = useState(false);

  const handleMove = (e: React.MouseEvent<HTMLElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -py * 8, ry: px * 9 });
  };

  const handleWishlist = () => {
    setBlooming(true);
    onToggleWishlist(plant.id);
    window.setTimeout(() => setBlooming(false), 500);
  };

  const outOfStock = plant.stock <= 0;
  const lowStock = plant.stock > 0 && plant.stock <= 8;
  const hasRealDiscount = plant.originalPrice > plant.price && plant.discountPct > 0;

  return (
    <article
      onMouseMove={handleMove}
      onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
      className="group relative flex flex-col"
      style={{
        transform: tilt.rx === 0 && tilt.ry === 0 ? undefined : `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        transition: tilt.rx === 0 && tilt.ry === 0 ? 'transform 0.4s cubic-bezier(0.16,1,0.3,1)' : 'transform 0.08s linear',
        willChange: tilt.rx === 0 && tilt.ry === 0 ? 'auto' : 'transform',
      }}
    >
      <Card
        elevation="low"
        padding={0}
        className="overflow-hidden flex flex-col flex-1 transition-shadow duration-300 group-hover:shadow-lg"
      >
        {/* Image Area */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          <button
            type="button"
            onClick={() => onInspect(plant)}
            className="w-full h-full block cursor-pointer"
            aria-label={`View ${plant.name}`}
          >
            <PlantMedia
              plant={plant}
              isNight={isNight}
              preferPhoto={Boolean(plant.imageUrl)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          </button>

          {/* Wishlist blooming heart */}
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={wishlisted ? `Remove ${plant.name} from wishlist` : `Save ${plant.name} to wishlist`}
            className={`absolute top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center bg-[var(--pb-surface-solid)]/92 border border-[var(--pb-border)] shadow-sm cursor-pointer transition-transform ${
              blooming ? 'animate-bloom-pop' : 'hover:scale-105'
            }`}
          >
            <Heart
              className={`w-4 h-4 transition-colors ${
                wishlisted ? 'fill-sunset text-sunset' : 'text-[var(--pb-ink)]'
              }`}
            />
            {blooming &&
              [0, 60, 120, 180, 240, 300].map((deg) => {
                const rad = (deg * Math.PI) / 180;
                return (
                  <span
                    key={deg}
                    aria-hidden="true"
                    className="pointer-events-none absolute w-2 h-2 rounded-full bg-sunset"
                    style={
                      {
                        '--tx': `${Math.cos(rad) * 20}px`,
                        '--ty': `${Math.sin(rad) * 20}px`,
                        animation: 'pb-petal-burst 0.52s ease-out forwards',
                      } as React.CSSProperties
                    }
                  />
                );
              })}
          </button>
        </div>

        {/* Card Content */}
        <div className="p-4 flex flex-col flex-1 gap-2">
          <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--pb-ink-muted)]">
            <span className="truncate">{plant.category}</span>
            {plant.reviewsCount > 0 ? (
              <span className="flex items-center gap-1 font-semibold text-[var(--pb-ink)] tabular-nums shrink-0">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {plant.rating.toFixed(1)} ({plant.reviewsCount})
              </span>
            ) : (
              <span className="text-[11px] font-medium text-[var(--pb-ink-muted)] shrink-0">
                {plant.difficulty}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onInspect(plant)}
            className="text-left cursor-pointer group/title"
          >
            <h3 className="pb-font-display text-[17px] font-bold leading-snug text-[var(--pb-ink)] group-hover/title:underline">
              {plant.name}
            </h3>
            <p className="text-xs italic text-[var(--pb-ink-muted)] truncate">{plant.scientificName}</p>
          </button>

          <p className="text-xs text-[var(--pb-ink-muted)]">
            {plant.sunlight} sun · Water every {plant.waterEveryDays}d · {plant.petSafe ? 'Pet safe' : 'Elevated shelf'}
          </p>

          <div className="mt-auto pt-3 border-t border-[var(--pb-border)] flex items-end justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-baseline gap-2 tabular-nums">
                <span className="text-lg font-extrabold text-[var(--pb-ink)]">
                  {formatINR(plant.price)}
                </span>
                {hasRealDiscount && (
                  <span className="text-xs line-through text-[var(--pb-ink-muted)]">
                    {formatINR(plant.originalPrice)}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {hasRealDiscount && (
                  <span className="text-[11px] font-semibold text-[var(--color-text-success)] tabular-nums">
                    {plant.discountPct}% off ·
                  </span>
                )}
                {outOfStock ? (
                  <Badge variant="error" label="Out of stock" />
                ) : lowStock ? (
                  <Badge variant="warning" label={`Only ${plant.stock} left`} />
                ) : (
                  <span className="text-[11px] text-[var(--pb-ink-muted)]">In stock</span>
                )}
              </div>
            </div>

            <Button
              variant="primary"
              size="sm"
              isDisabled={outOfStock}
              icon={<Plus className="w-3.5 h-3.5" aria-hidden="true" />}
              label={outOfStock ? 'Sold out' : 'Add'}
              onClick={(e) => onAddToCart(plant, e)}
            />
          </div>
        </div>
      </Card>
    </article>
  );
};

interface ShopSectionProps {
  plants: Plant[];
  banners?: StoreBanner[];
  isNight: boolean;
  activeCategory: 'All' | PlantCategory;
  onCategoryChange: (c: 'All' | PlantCategory) => void;
  query: string;
  onQueryChange: (q: string) => void;
  filters: ShopFilters;
  onFiltersChange: (f: ShopFilters) => void;
  wishlistIds: string[];
  onToggleWishlist: (id: string) => void;
  onInspectPlant: (plant: Plant) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>) => void;
  onSurpriseMe: (e: React.MouseEvent<HTMLButtonElement>) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
}

export const ShopSection: React.FC<ShopSectionProps> = ({
  plants,
  banners = [],
  isNight,
  activeCategory,
  onCategoryChange,
  query,
  onQueryChange,
  filters,
  onFiltersChange,
  wishlistIds,
  onToggleWishlist,
  onInspectPlant,
  onAddToCart,
  onSurpriseMe,
  searchInputRef,
}) => {
  const [sortMode, setSortMode] = useState<SortMode>('featured');

  const activeBanners = banners.filter((b) => b.active);

  const filtered = useMemo(() => {
    let list = query.trim() ? searchPlantsFuzzy(plants, query) : [...plants];
    if (activeCategory !== 'All') {
      list = list.filter((p) => p.category === activeCategory);
    }
    list = list.filter((p) => p.price <= filters.maxPrice);
    if (filters.sunlight !== 'All') list = list.filter((p) => p.sunlight === filters.sunlight);
    if (filters.watering !== 'All') list = list.filter((p) => p.watering === filters.watering);
    if (filters.petSafeOnly) list = list.filter((p) => p.petSafe);
    if (filters.room !== 'All') list = list.filter((p) => p.roomTypes.includes(filters.room as never));

    if (sortMode === 'price-asc') list.sort((a, b) => a.price - b.price);
    else if (sortMode === 'price-desc') list.sort((a, b) => b.price - a.price);
    else if (sortMode === 'rating') list.sort((a, b) => b.rating - a.rating);
    else if (sortMode === 'stock') list.sort((a, b) => b.stock - a.stock);

    return list;
  }, [plants, activeCategory, query, filters, sortMode]);

  return (
    <section id="shop" className="py-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1380px] space-y-8">
        {/* Live Storefront Banners (managed from Admin Console) */}
        {activeBanners.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeBanners.map((b) => (
              <div
                key={b.slug}
                className="rounded-2xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Megaphone
                    className="w-4 h-4 shrink-0 mt-0.5"
                    style={{ color: b.accentHex || '#C6FF3D' }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{b.title}</p>
                    <p className="text-[11px] text-[var(--pb-ink-muted)] truncate">{b.subtitle}</p>
                  </div>
                </div>
                {b.ctaHref && (
                  <Button
                    variant="secondary"
                    size="sm"
                    label={b.ctaLabel || 'Explore'}
                    onClick={() => {
                      if (b.ctaHref.startsWith('#')) {
                        const target = document.getElementById(b.ctaHref.slice(1));
                        target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      } else {
                        onCategoryChange('Seasonal Offers');
                      }
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <p className="pb-font-pixel text-[10px] tracking-widest text-[var(--pb-ink-muted)]">
            PLANET BLOOM NURSERY
          </p>
          <h2 className="pb-font-display text-[clamp(2rem,4vw,3.25rem)] font-extrabold leading-tight text-[var(--pb-ink)] [text-wrap:balance]">
            Shop all {plants.length} plants &amp; saplings
          </h2>
          <p className="text-sm sm:text-[15px] text-[var(--pb-ink-muted)]">
            Free moss-wrapped shipping across India above ₹999. Tap any plant to zoom in, check pincode delivery, and pick your size &amp; pot.
          </p>
        </div>

        {/* Magical Search Bar */}
        <MagicalSearchBar
          plants={plants}
          isNight={isNight}
          query={query}
          onQueryChange={onQueryChange}
          filters={filters}
          onFiltersChange={onFiltersChange}
          onInspectPlant={onInspectPlant}
          onSurpriseMe={onSurpriseMe}
          inputRef={searchInputRef}
        />

        {/* Category Filter Tabs + Sort */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--pb-border)] pb-3">
          <div className="min-w-0 flex-1 overflow-x-auto pb-no-scrollbar">
            <TabList
              value={activeCategory}
              onChange={(val) => onCategoryChange(val as 'All' | PlantCategory)}
              size="sm"
              overflow="auto"
            >
              {CATEGORIES.map((cat) => (
                <Tab key={cat} value={cat} label={cat} />
              ))}
            </TabList>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[var(--pb-ink-muted)] tabular-nums whitespace-nowrap">
              {filtered.length} plants
            </span>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort plants"
              className="min-h-[38px] rounded-[var(--radius-element)] border border-[var(--color-border-control)] bg-[var(--pb-surface-solid)] text-[var(--pb-ink)] px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
              <option value="stock">Availability</option>
            </select>
          </div>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <Card padding={6}>
            <EmptyState
              icon={<ShoppingBag className="w-8 h-8" />}
              title="No plants match those filters"
              description="Try raising your max price or switching sunlight back to Any."
              actions={
                <Button
                  variant="primary"
                  size="md"
                  label={`Show All ${plants.length} Plants`}
                  onClick={() => {
                    onQueryChange('');
                    onCategoryChange('All');
                    onFiltersChange({
                      maxPrice: 2500,
                      sunlight: 'All',
                      watering: 'All',
                      petSafeOnly: false,
                      room: 'All',
                    });
                  }}
                />
              }
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 items-stretch">
            {filtered.map((plant) => (
              <ProductTiltCard
                key={plant.id}
                plant={plant}
                isNight={isNight}
                wishlisted={wishlistIds.includes(plant.id)}
                onToggleWishlist={onToggleWishlist}
                onInspect={onInspectPlant}
                onAddToCart={onAddToCart}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
