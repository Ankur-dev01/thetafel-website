'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { slugProblem, type SlugProblem } from '@/lib/restaurants/slug';

type Labels = {
  title: string;
  intro: string;
  prefix: string;
  label: string;
  preview: string;
  available: string;
  taken: string;
  checking: string;
  save: string;
  saving: string;
  saved: string;
  unchanged: string;
  cooldown: string; // contains {date}
  confirm: string; // contains {slug}
  error: string;
  problems: Record<SlugProblem, string>;
};

type Props = {
  currentSlug: string;
  /** ISO time the owner may change the slug again, or null. */
  cooldownEndsAt: string | null;
  locale: 'nl' | 'en';
  labels: Labels;
};

const labelStyle = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 600 } as const;
const bodyStyle = { fontFamily: 'var(--font-jost), Jost, sans-serif', fontWeight: 400 } as const;

type CheckState = 'idle' | 'checking' | 'available' | 'taken';

export default function SlugCard({ currentSlug, cooldownEndsAt: initialCooldown, locale, labels }: Props) {
  const router = useRouter();
  const [slug, setSlug] = useState(currentSlug);
  const [current, setCurrent] = useState(currentSlug);
  const [cooldown, setCooldown] = useState<string | null>(initialCooldown);
  // Result of the last availability request, keyed by the slug it was for.
  const [result, setResult] = useState<{ slug: string; state: 'available' | 'taken' } | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const value = slug.trim().toLowerCase();
  const changed = value !== current && value !== '';
  const problem = changed ? slugProblem(value) : null;

  // Debounced availability check (shape problems are caught locally, no request).
  // State is only set inside the timer callback, never synchronously in the effect.
  useEffect(() => {
    if (!changed || problem) return;
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/dashboard/business/slug?slug=${encodeURIComponent(value)}`, { signal: ctl.signal });
        const json = await res.json();
        if (json?.cooldown_ends_at) setCooldown(json.cooldown_ends_at);
        setResult({ slug: value, state: json?.available === true ? 'available' : 'taken' });
      } catch {
        // network hiccup: stay in "checking"; typing again retries
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [value, changed, problem]);

  // The server only ever hands over a cooldown that is still in the future.
  const cooldownActive = cooldown !== null;
  const check: CheckState = !changed || problem ? 'idle' : result && result.slug === value ? result.state : 'checking';
  const cooldownDate = cooldown
    ? new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(cooldown))
    : null;

  const canSave = changed && !problem && check === 'available' && !pending && !cooldownActive;

  async function save() {
    if (!canSave) return;
    if (!window.confirm(labels.confirm.replace('{slug}', value))) return;
    setPending(true);
    setMessage(null);
    try {
      const res = await fetch('/api/dashboard/business/slug', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: value }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json?.ok) {
        setCurrent(json.slug);
        setSlug(json.slug);
        setCooldown(new Date(Date.now() + 30 * 86_400_000).toISOString());
        setMessage({ kind: 'ok', text: labels.saved });
        router.refresh();
      } else if (json?.code === 'cooldown') {
        setCooldown(json.cooldown_ends_at ?? null);
      } else if (json?.code === 'taken') {
        setResult({ slug: value, state: 'taken' });
      } else {
        const known = labels.problems[json?.code as SlugProblem];
        setMessage({ kind: 'error', text: known ?? labels.error });
      }
    } catch {
      setMessage({ kind: 'error', text: labels.error });
    } finally {
      setPending(false);
    }
  }

  const hint = problem
    ? { text: labels.problems[problem], tone: 'error' as const }
    : changed && check === 'checking'
      ? { text: labels.checking, tone: 'muted' as const }
      : changed && check === 'taken'
        ? { text: labels.taken, tone: 'error' as const }
        : changed && check === 'available'
          ? { text: labels.available, tone: 'ok' as const }
          : null;
  const toneClass = hint?.tone === 'error' ? 'text-[#b3261e]' : hint?.tone === 'ok' ? 'text-[#2e7d32]' : 'text-[#8c8577]';

  return (
    <section className="mb-8 rounded-2xl border border-[#f0e8d8] bg-white p-5" data-testid="slug-card">
      <h2 className="text-[13px] uppercase tracking-[0.08em] text-[#1e1508]" style={labelStyle}>
        {labels.title}
      </h2>
      <p className="mt-1 text-[13px] text-[#8c8577]" style={bodyStyle}>
        {labels.intro}
      </p>

      <label
        className="mt-4 block text-[12px] uppercase tracking-[0.08em] text-[#8c8577]"
        style={labelStyle}
        htmlFor="restaurant-slug"
      >
        {labels.label}
      </label>
      <div className="mt-1 flex items-stretch overflow-hidden rounded-lg border border-[#e4dbc8] focus-within:border-[#d4820a]">
        <span className="flex items-center bg-[#faf6ee] px-3 text-[13px] text-[#8c8577]" style={bodyStyle}>
          {labels.prefix}
        </span>
        <input
          id="restaurant-slug"
          data-testid="slug-input"
          value={slug}
          onChange={(e) => {
            setSlug(e.target.value);
            setMessage(null);
          }}
          maxLength={60}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          disabled={cooldownActive}
          className="min-w-0 flex-1 px-3 py-2 text-[14px] text-[#1e1508] outline-none disabled:bg-[#faf6ee]"
          style={bodyStyle}
        />
      </div>

      <p className="mt-2 text-[12px] text-[#8c8577]" style={bodyStyle} data-testid="slug-preview">
        {labels.preview}:{' '}
        <span className="text-[#1e1508]">
          {labels.prefix}
          {value || '…'}
        </span>
      </p>
      {hint && (
        <p className={`mt-1 text-[12px] ${toneClass}`} style={bodyStyle} data-testid="slug-hint">
          {hint.text}
        </p>
      )}
      {cooldownActive && cooldownDate && (
        <p className="mt-2 text-[12px] text-[#8c8577]" style={bodyStyle} data-testid="slug-cooldown">
          {labels.cooldown.replace('{date}', cooldownDate)}
        </p>
      )}
      {message && (
        <p
          className={`mt-2 text-[12px] ${message.kind === 'ok' ? 'text-[#2e7d32]' : 'text-[#b3261e]'}`}
          style={bodyStyle}
          data-testid="slug-message"
        >
          {message.text}
        </p>
      )}

      <button
        type="button"
        onClick={save}
        disabled={!canSave}
        data-testid="slug-save"
        className="mt-4 rounded-full bg-[#d4820a] px-5 py-2 text-[12px] uppercase tracking-[0.08em] text-[#1e1508] disabled:opacity-40"
        style={labelStyle}
      >
        {pending ? labels.saving : labels.save}
      </button>
    </section>
  );
}
