import { readFile } from 'fs/promises'
import path from 'path'
import Nav from '@/components/layout/Nav'
import Footer from '@/components/layout/Footer'
import LegalDocument from '@/components/legal/LegalDocument'
import { CURRENT_TERMS_VERSION } from '@/lib/legal/versions'
import { getTranslations } from 'next-intl/server'
import { marketingAlternates } from '@/lib/seo/alternates'


type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: 'meta' })
  return {
    title: t('termsTitle'),
    alternates: marketingAlternates(locale, '/algemene-voorwaarden'),
  }
}

export default async function AlgemeneVoorwaardenPage({ params }: Props) {
  const { locale } = await params
  const lang: 'nl' | 'en' = locale === 'en' ? 'en' : 'nl'
  const filePath = path.join(
    process.cwd(),
    'lib',
    'legal',
    'terms',
    `v${CURRENT_TERMS_VERSION}`,
    `terms_${lang}.md`
  )
  const markdown = await readFile(filePath, 'utf-8')

  return (
    <>
      <Nav solid />
      <main style={{ backgroundColor: 'var(--cream)', minHeight: '100vh' }}>
        <LegalDocument markdown={markdown} locale={lang} />
      </main>
      <Footer />
    </>
  )
}
