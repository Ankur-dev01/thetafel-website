// app/[locale]/r/[slug]/book/page.tsx
//
// Reservation entry point. Loads BookingConfig + open days + zones server-side,
// then mounts the client step shell with the real step content.

import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { loadBookingConfig } from '@/lib/booking/config';
import { loadOpenDaysOfWeek } from '@/lib/booking/openingHours';
import { loadBookableZones } from '@/lib/booking/zones';
import { BookingFlowProvider } from '@/lib/booking/state';
import { BookingStepShell } from '@/components/consumer/booking/BookingStepShell';
import { StepRenderer } from '@/components/consumer/booking/StepRenderer';
import { PausedBanner } from '@/components/consumer/PausedBanner';
import { PlatformPausedBanner } from '@/components/consumer/PlatformPausedBanner';
import { getPlatformFlag } from '@/lib/platform/flags';
import { HeroBand } from '@/components/consumer/HeroBand';
import HideInEmbed from '@/components/consumer/HideInEmbed';
import { resolveRestaurantBySlug } from '@/lib/consumer/resolveRestaurant';
import { buildRestaurantMetadata } from '@/lib/consumer/metadata';
import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

interface PageProps {
  params: Promise<{ locale: string; slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params;
  const restaurant = await resolveRestaurantBySlug(slug);
  return buildRestaurantMetadata({
    restaurant,
    locale: locale as 'nl' | 'en',
    slug,
    intent: 'book',
  });
}

export default async function BookingEntryPage({ params }: PageProps) {
  const { locale, slug } = await params;
  const result = await loadBookingConfig(slug);

  // Unfinished / non-live restaurants are not public: same 404 as an unknown slug.
  if (!result.ok && (result.error === 'restaurant_not_found' || result.error === 'restaurant_not_live')) {
    notFound();
  }

  if (!result.ok) {
    const t = await getTranslations({ locale, namespace: 'booking.errors' });
    const messageKey =
      result.error === 'restaurant_not_live' ? 'restaurant_not_live' : 'reservations_disabled';
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          padding: '80px 20px',
          gap: 12,
        }}
      >
        <h1
          style={{
            fontFamily: 'var(--font-raleway), serif',
            fontWeight: 900,
            fontSize: 'clamp(22px, 4vw, 32px)',
            color: 'var(--night, #0f0d08)',
            lineHeight: 1.2,
            margin: 0,
          }}
        >
          {t(messageKey)}
        </h1>
      </div>
    );
  }

  const config = result.config;

  if (config.pausedAt !== null) {
    const displayName = config.displayName ?? config.legalName ?? config.slug;
    const restaurantHref = `/${locale}/r/${config.slug}`;
    const restaurant = await resolveRestaurantBySlug(config.slug);
    return (
      <>
        <HideInEmbed>
          <HeroBand photo={restaurant?.hero_image_url ?? null} name={displayName} />
        </HideInEmbed>
        <BookingFlowProvider config={config}>
          <BookingStepShell restaurantName={displayName} restaurantHref={restaurantHref}>
            <PausedBanner />
          </BookingStepShell>
        </BookingFlowProvider>
      </>
    );
  }

  if (await getPlatformFlag('bookings_paused')) {
    const displayName = config.displayName ?? config.legalName ?? config.slug;
    const restaurantHref = `/${locale}/r/${config.slug}`;
    const restaurant = await resolveRestaurantBySlug(config.slug);
    return (
      <>
        <HideInEmbed>
          <HeroBand photo={restaurant?.hero_image_url ?? null} name={displayName} />
        </HideInEmbed>
        <BookingFlowProvider config={config}>
          <BookingStepShell restaurantName={displayName} restaurantHref={restaurantHref}>
            <PlatformPausedBanner kind="bookings" phone={config.contactPhone} />
          </BookingStepShell>
        </BookingFlowProvider>
      </>
    );
  }

  const [openDaysOfWeek, zones, restaurant] = await Promise.all([
    loadOpenDaysOfWeek(config.restaurantId, config.hoursPerServiceOverride),
    loadBookableZones(config.restaurantId),
    resolveRestaurantBySlug(config.slug),
  ]);

  const displayName = config.displayName ?? config.legalName ?? config.slug;
  const restaurantHref = `/${locale}/r/${config.slug}`;

  return (
    <>
      <HideInEmbed>
        <HeroBand photo={restaurant?.hero_image_url ?? null} name={displayName} />
      </HideInEmbed>
      <BookingFlowProvider config={config}>
        <BookingStepShell restaurantName={displayName} restaurantHref={restaurantHref}>
          <StepRenderer config={config} openDaysOfWeek={openDaysOfWeek} zones={zones} />
        </BookingStepShell>
      </BookingFlowProvider>
    </>
  );
}
