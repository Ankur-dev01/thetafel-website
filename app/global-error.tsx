'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="nl">
      <body style={{ fontFamily: 'sans-serif', padding: '64px 24px', textAlign: 'center' }}>
        <h1>Er ging iets mis / Something went wrong</h1>
        <p>Probeer de pagina te verversen. Try refreshing the page.</p>
      </body>
    </html>
  )
}
