import React, { useState } from 'react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Home, Search, ShoppingBag, Sprout } from 'lucide-react';

interface NotFoundViewProps {
  onGoHome: () => void;
  onGoShop: () => void;
  onSearch?: (term: string) => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({
  onGoHome,
  onGoShop,
  onSearch,
}) => {
  const [term, setTerm] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = term.trim();
    if (!cleaned) return;
    if (onSearch) onSearch(cleaned);
    else onGoShop();
  };

  return (
    <section
      aria-labelledby="not-found-heading"
      className="min-h-screen flex items-center justify-center px-4 py-24 bg-[var(--pb-bg)] text-[var(--pb-ink)]"
    >
      <Card elevation="med" padding={6} className="w-full max-w-lg text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-[var(--color-background-green)] border border-[var(--color-border-green)] flex items-center justify-center text-[var(--color-text-green)]">
          <Sprout className="w-7 h-7" aria-hidden="true" />
        </div>

        <div className="flex justify-center">
          <Badge variant="green" label="Error 404 · Lost Leaf" />
        </div>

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

        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2 pt-1 items-stretch sm:items-end" role="search">
          <div className="flex-1 text-left">
            <TextInput
              type="search"
              label="Search plants"
              isLabelHidden
              hasClear
              startIcon={<Search className="w-4 h-4" aria-hidden="true" />}
              value={term}
              onChange={(val) => setTerm(val)}
              placeholder="Search Monstera, Coconut, Tulsi…"
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            size="md"
            icon={<Search className="w-4 h-4" aria-hidden="true" />}
            label="Search"
          />
        </form>

        <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <Button
            variant="primary"
            size="lg"
            icon={<Home className="w-4 h-4" aria-hidden="true" />}
            label="Back to Home"
            onClick={onGoHome}
          />
          <Button
            variant="secondary"
            size="lg"
            icon={<ShoppingBag className="w-4 h-4" aria-hidden="true" />}
            label="Browse Plants"
            onClick={onGoShop}
          />
        </div>
      </Card>
    </section>
  );
};
