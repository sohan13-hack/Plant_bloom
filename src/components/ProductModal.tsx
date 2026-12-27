import React, { useState } from 'react';
import {
  Check,
  Droplets,
  Heart,
  MapPin,
  PawPrint,
  ShoppingBag,
  Sparkles,
  Sprout,
  Star,
  Sun,
  Thermometer,
  Truck,
  X,
} from 'lucide-react';
import { POT_OPTIONS, PLANTS } from '../data/plants';
import { Plant, PlantReview, PotStyle } from '../types';
import { formatINR } from '../utils/storage';
import { checkPincodeApi } from '../utils/api';
import { PlantMedia } from './BotanicalArt';

interface ProductModalProps {
  plant: Plant;
  isNight: boolean;
  wishlisted: boolean;
  onClose: () => void;
  onToggleWishlist: (id: string) => void;
  onAddToCart: (plant: Plant, e: React.MouseEvent<HTMLElement>, potStyle: PotStyle, extra: number) => void;
  onBuyNow: (plant: Plant, potStyle: PotStyle, extra: number) => void;
  onAddToGarden: (plant: Plant) => void;
  onInspectPlant: (plant: Plant) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  plant,
  isNight,
  wishlisted,
  onClose,
  onToggleWishlist,
  onAddToCart,
  onBuyNow,
  onAddToGarden,
  onInspectPlant,
}) => {
  const [selectedPot, setSelectedPot] = useState(POT_OPTIONS[0]);
  const [preferPhoto, setPreferPhoto] = useState(Boolean(plant.imageUrl));
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null);
  const [pincode, setPincode] = useState('');
  const [pinStatus, setPinStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [localReviews, setLocalReviews] = useState<PlantReview[]>(plant.reviews);
  const [revName, setRevName] = useState('');
  const [revText, setRevText] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [addedGarden, setAddedGarden] = useState(false);

  const totalPrice = plant.price + selectedPot.extra;
  const related = PLANTS.filter(
    (p) => p.id !== plant.id && (p.category === plant.category || p.regionId === plant.regionId),
  ).slice(0, 4);

  const handleCheckPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(cleaned)) {
      setPinStatus({ ok: false, msg: 'Enter a valid 6-digit Indian pincode (e.g. 721101).' });
      return;
    }
    setPinStatus({ ok: true, msg: 'Checking delivery availability…' });
    const res = await checkPincodeApi(cleaned);
    if (!res.ok) {
      setPinStatus({ ok: false, msg: res.error });
      return;
    }
    setPinStatus({
      ok: res.data.serviceable,
      msg: `${res.data.message} (${res.data.zone})`,
    });
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!revText.trim()) return;
    setLocalReviews((prev) => [
      {
        id: `local-${Date.now()}`,
        author: revName.trim() || 'Plant Parent',
        city: 'India',
        rating: revRating,
        date: 'Just now',
        comment: revText.trim(),
      },
      ...prev,
    ]);
    setRevName('');
    setRevText('');
    setRevRating(5);
  };

  const handleZoomMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setZoomOrigin({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={plant.name}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-[1060px] max-h-[92vh] overflow-y-auto rounded-3xl bg-[var(--pb-surface-solid)] border border-[var(--pb-border)] text-[var(--pb-ink)] shadow-2xl p-5 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product view"
          className="sticky top-0 ml-auto mb-2 z-20 flex items-center justify-center w-9 h-9 rounded-full bg-[var(--pb-surface-muted)] text-[var(--pb-ink)] hover:bg-lime-neon hover:text-forest-950 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Gallery with hover zoom */}
          <div className="lg:col-span-6 space-y-3">
            <div
              onMouseMove={handleZoomMove}
              onMouseLeave={() => setZoomOrigin(null)}
              className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[var(--pb-border)] cursor-zoom-in"
            >
              <div
                className="w-full h-full transition-transform duration-150"
                style={
                  zoomOrigin
                    ? { transform: 'scale(1.85)', transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%` }
                    : undefined
                }
              >
                <PlantMedia plant={plant} isNight={isNight} preferPhoto={preferPhoto} />
              </div>
              <span className="pointer-events-none absolute bottom-3 left-3 px-2.5 py-1 rounded-md bg-black/65 text-cream text-[11px] font-medium">
                Hover to zoom
              </span>
            </div>

            {plant.imageUrl && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreferPhoto(true)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    preferPhoto
                      ? 'bg-forest-900 text-lime-neon border-forest-900 dark:bg-lime-neon dark:text-forest-950'
                      : 'border-[var(--pb-border)] text-[var(--pb-ink-muted)]'
                  }`}
                >
                  Studio Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPreferPhoto(false)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                    !preferPhoto
                      ? 'bg-forest-900 text-lime-neon border-forest-900 dark:bg-lime-neon dark:text-forest-950'
                      : 'border-[var(--pb-border)] text-[var(--pb-ink-muted)]'
                  }`}
                >
                  Botanical Card
                </button>
              </div>
            )}

            {/* Fun fact strip */}
            <div className="rounded-xl bg-[var(--pb-surface-muted)]/60 p-3.5 text-xs leading-relaxed text-[var(--pb-ink)] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-sunset shrink-0 mt-0.5" />
              <span>
                <strong>Fun fact:</strong> {plant.funFact}
              </span>
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6 space-y-5">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[var(--pb-ink-muted)]">
                {plant.category} · Native to {plant.origin} · {plant.difficulty}
              </p>
              <h2 className="pb-font-display text-3xl font-extrabold leading-tight">{plant.name}</h2>
              <p className="text-sm italic text-[var(--pb-ink-muted)]">{plant.scientificName}</p>
              <div className="flex items-center gap-2 pt-1 text-xs font-semibold">
                <span className="flex items-center gap-1 tabular-nums">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {plant.rating.toFixed(1)}
                </span>
                <span className="text-[var(--pb-ink-muted)]">· {plant.reviewsCount + localReviews.length - plant.reviews.length} ratings</span>
                <span className="text-[var(--pb-ink-muted)]">·</span>
                <span className="text-forest-700 dark:text-lime-neon">
                  {plant.stock <= 8 ? `Only ${plant.stock} left` : 'In stock & ready to ship'}
                </span>
              </div>
            </div>

            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="pb-font-display text-3xl font-extrabold">{formatINR(totalPrice)}</span>
              <span className="text-sm line-through text-[var(--pb-ink-muted)]">
                {formatINR(plant.originalPrice + selectedPot.extra)}
              </span>
              <span className="text-xs font-bold text-sunset-deep dark:text-sunset">
                Save {plant.discountPct}%
              </span>
            </div>

            <p className="text-sm leading-relaxed text-[var(--pb-ink-muted)]">{plant.description}</p>

            {/* Pot selector */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--pb-ink)]">
                Planter finish: <span className="font-normal text-[var(--pb-ink-muted)]">{selectedPot.style} ({selectedPot.note})</span>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {POT_OPTIONS.map((pot) => {
                  const active = pot.style === selectedPot.style;
                  return (
                    <button
                      key={pot.style}
                      type="button"
                      onClick={() => setSelectedPot(pot)}
                      className={`p-2 rounded-xl border text-left cursor-pointer transition-all ${
                        active
                          ? 'border-forest-900 dark:border-lime-neon bg-[var(--pb-surface-muted)]'
                          : 'border-[var(--pb-border)] hover:border-forest-700'
                      }`}
                    >
                      <span
                        className="block w-5 h-5 rounded-full border border-black/15 mb-1.5"
                        style={{ backgroundColor: pot.swatch }}
                      />
                      <span className="block text-[11px] font-bold leading-tight">{pot.style}</span>
                      <span className="block text-[10px] text-[var(--pb-ink-muted)] tabular-nums">
                        {pot.extra === 0 ? 'Included' : `+${formatINR(pot.extra)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={(e) => onAddToCart(plant, e, selectedPot.style, selectedPot.extra)}
                className="flex-1 min-w-[140px] py-3 px-4 rounded-xl bg-lime-neon text-forest-950 font-bold text-sm flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                Add to Cart
              </button>
              <button
                type="button"
                onClick={() => onBuyNow(plant, selectedPot.style, selectedPot.extra)}
                className="flex-1 min-w-[130px] py-3 px-4 rounded-xl bg-forest-900 text-cream dark:bg-lavender dark:text-forest-950 font-bold text-sm hover:opacity-90 cursor-pointer"
              >
                Buy Now
              </button>
              <button
                type="button"
                onClick={() => onToggleWishlist(plant.id)}
                aria-label="Toggle wishlist"
                className="p-3 rounded-xl border border-[var(--pb-border)] hover:border-sunset cursor-pointer"
              >
                <Heart className={`w-5 h-5 ${wishlisted ? 'fill-sunset text-sunset' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onAddToGarden(plant);
                setAddedGarden(true);
              }}
              className="w-full py-2.5 rounded-xl border border-[var(--pb-border)] text-xs font-semibold flex items-center justify-center gap-2 hover:border-lime-neon cursor-pointer"
            >
              {addedGarden ? <Check className="w-4 h-4 text-forest-700 dark:text-lime-neon" /> : <Sprout className="w-4 h-4" />}
              {addedGarden ? 'Added to My Garden Tracker!' : 'Add to My Garden Tracker'}
            </button>

            {/* Care Spec Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-[var(--pb-border)] text-xs">
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <Sun className="w-3.5 h-3.5" /> Light
                </span>
                <p className="font-bold">{plant.sunlight}</p>
              </div>
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <Droplets className="w-3.5 h-3.5" /> Water
                </span>
                <p className="font-bold">Every {plant.waterEveryDays}d</p>
              </div>
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <Thermometer className="w-3.5 h-3.5" /> Temp
                </span>
                <p className="font-bold">{plant.tempRange}</p>
              </div>
              <div className="space-y-0.5">
                <span className="flex items-center gap-1 text-[var(--pb-ink-muted)]">
                  <PawPrint className="w-3.5 h-3.5" /> Pets
                </span>
                <p className="font-bold">{plant.petSafe ? 'Pet Safe' : 'Keep High'}</p>
              </div>
            </div>

            {/* Pincode Delivery Check */}
            <form onSubmit={handleCheckPin} className="rounded-xl bg-[var(--pb-surface-muted)]/55 p-3.5 space-y-2">
              <label className="text-xs font-bold flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5" />
                Check delivery date by pincode
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit pincode (e.g. 560001)"
                  className="flex-1 rounded-lg border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] px-3 py-2 text-xs tabular-nums focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-forest-900 text-lime-neon dark:bg-lime-neon dark:text-forest-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                >
                  Check
                </button>
              </div>
              {pinStatus && (
                <p className={`text-[11px] font-medium flex items-center gap-1.5 ${pinStatus.ok ? 'text-forest-700 dark:text-lime-neon' : 'text-sunset-deep dark:text-sunset'}`}>
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {pinStatus.msg}
                </p>
              )}
            </form>
          </div>
        </div>

        {/* Reviews Section */}
        <div className="mt-10 pt-6 border-t border-[var(--pb-border)] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 space-y-3">
            <h3 className="pb-font-display text-xl font-bold">Community Reviews ({localReviews.length})</h3>
            {localReviews.map((rev) => (
              <div key={rev.id} className="rounded-xl bg-[var(--pb-bg)] border border-[var(--pb-border)] p-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold">
                    {rev.author} <span className="font-normal text-[var(--pb-ink-muted)]">· {rev.city}</span>
                  </span>
                  <span className="text-[var(--pb-ink-muted)]">{rev.date}</span>
                </div>
                <div className="flex gap-0.5">
                  {Array.from({ length: rev.rating }).map((_, i) => (
                    <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </div>
                <p className="text-sm text-[var(--pb-ink-muted)]">{rev.comment}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handleReviewSubmit} className="lg:col-span-5 space-y-3">
            <h4 className="pb-font-display text-lg font-bold">Leave a quick review</h4>
            <input
              type="text"
              value={revName}
              onChange={(e) => setRevName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3 py-2 text-xs"
            />
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setRevRating(n)}
                  aria-label={`Rate ${n} stars`}
                  className="p-1 cursor-pointer"
                >
                  <Star className={`w-5 h-5 ${n <= revRating ? 'fill-amber-400 text-amber-400' : 'text-[var(--pb-ink-muted)]'}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              value={revText}
              onChange={(e) => setRevText(e.target.value)}
              placeholder="How is your plant doing?"
              className="w-full rounded-lg border border-[var(--pb-border)] bg-[var(--pb-bg)] px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-forest-900 text-lime-neon dark:bg-lime-neon dark:text-forest-950 text-xs font-bold cursor-pointer"
            >
              Post Review
            </button>
          </form>
        </div>

        {/* Related Plants */}
        {related.length > 0 && (
          <div className="mt-10 pt-6 border-t border-[var(--pb-border)]">
            <h3 className="pb-font-display text-xl font-bold mb-4">Pairs well with</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {related.map((rp) => (
                <button
                  key={rp.id}
                  type="button"
                  onClick={() => onInspectPlant(rp)}
                  className="rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] overflow-hidden text-left hover:border-lime-neon cursor-pointer transition-colors"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <PlantMedia plant={rp} isNight={isNight} preferPhoto={Boolean(rp.imageUrl)} />
                  </div>
                  <div className="p-2.5">
                    <p className="text-xs font-bold truncate">{rp.name}</p>
                    <p className="text-[11px] text-[var(--pb-ink-muted)] tabular-nums">{formatINR(rp.price)}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
