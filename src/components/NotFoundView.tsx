import React from 'react';
import { Home, ShoppingBag, Sprout } from 'lucide-react';

interface NotFoundViewProps {
  onGoHome: () => void;
  onGoShop: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ onGoHome, onGoShop }) => {
  return (
    <section
      aria-labelledby="not-found-heading"
      className="min-h-screen flex items-center justify-center px-4 py-24 bg-[var(--pb-bg)] text-[var(--pb-ink)]"
    >
      <div className="w-full max-w-lg rounded-3xl border border-[var(--pb-border)] bg-[var(--pb-surface-solid)] p-7 sm:p-10 text-center space-y-5 shadow-xl">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-lime-neon/20 border border-lime-neon/50 flex items-center justify-center text-forest-800 dark:text-lime-neon">
          <Sprout className="w-7 h-7" aria-hidden="true" />
        </div>

        <p className="pb-font-pixel text-[11px] uppercase tracking-widest text-forest-700 dark:text-lime-neon">
          Error 404 · Lost Leaf
        </p>

        <h1
          id="not-found-heading"
          className="pb-font-display text-3xl sm:text-4xl font-extrabold tracking-tight"
        >
          This pot is empty.
        </h1>

        <p className="text-sm text-[var(--pb-ink-muted)] leading-relaxed">
          We couldn&apos;t find the page you were looking for. It may have been moved,
          pruned, or typed with a stray sprout in the URL.
        </p>

        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-lime-neon text-forest-950 font-extrabold text-sm hover:brightness-95 transition-all cursor-pointer"
          >
            <Home className="w-4 h-4" aria-hidden="true" />
            Back to Home
          </button>
          <button
            type="button"
            onClick={onGoShop}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-[var(--pb-border)] bg-[var(--pb-bg)] text-[var(--pb-ink)] font-bold text-sm hover:border-lime-neon transition-all cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" aria-hidden="true" />
            Browse Plants
          </button>
        </div>
      </div>
    </section>
  );
};
