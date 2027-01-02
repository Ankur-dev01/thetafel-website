import Nav from '@/components/layout/Nav'
import HomeHero from '@/components/home/HomeHero'
import Products from '@/components/home/Products'
import GuestList from '@/components/home/GuestList'
import HowItStarts from '@/components/home/HowItStarts'
import Pricing from '@/components/home/Pricing'
import FinalCta from '@/components/home/FinalCta'
import Faq from '@/components/home/Faq'
import Footer from '@/components/layout/Footer'
import styles from '@/components/home/home.module.css'
import { marketingAlternates } from '@/lib/seo/alternates'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  return { alternates: marketingAlternates(locale, '') }
}

export default function Home() {
  return (
    <main className={styles.page}>
      <Nav hero />
      <HomeHero />
      <Products />
      <GuestList />
      <HowItStarts />
      <Pricing />
      <div className={styles.afterPricing} data-after-pricing="">
        {/* As long as this is behind the navbar, the page there is light. */}
        <span id="cta-light" data-tone="" aria-hidden="true" />
        <FinalCta />
        <Faq />
      </div>
      <Footer />
    </main>
  )
}
