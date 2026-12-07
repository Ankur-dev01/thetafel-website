'use client'

import { useState } from 'react'
import { Button, inputClasses } from '@/components/dashboard/kit'
import { useCopy } from './useCopy'

type Props = {
  shareUrl: string
  qrSvg: string
  restaurantSlug: string
  /** Tells two copies on one page apart (ids, test ids, file name), e.g. 'takeaway'. */
  variant?: string
  labels: {
    copy: string
    copied: string
    downloadQr: string
    downloading: string
  }
}

export default function ShareActions({
  shareUrl,
  qrSvg,
  restaurantSlug,
  variant,
  labels,
}: Props) {
  const suffix = variant ? `-${variant}` : ''
  const { copied, copy } = useCopy(shareUrl, `share-url-display${suffix}`)
  const [downloading, setDownloading] = useState(false)

  async function handleDownload() {
    setDownloading(true)
    try {
      // Rasterise the server-rendered SVG to a 1024x1024 PNG on the client.
      // 1024 is large enough to print on a table tent without pixelation.
      const svgBlob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' })
      const svgUrl = URL.createObjectURL(svgBlob)

      const img = new Image()
      img.crossOrigin = 'anonymous'
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve()
        img.onerror = () => reject(new Error('QR image load failed'))
        img.src = svgUrl
      })

      const canvas = document.createElement('canvas')
      canvas.width = 1024
      canvas.height = 1024
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('canvas 2d context unavailable')
      // White background so printed QR has a solid quiet zone
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, 1024, 1024)
      ctx.drawImage(img, 0, 0, 1024, 1024)

      URL.revokeObjectURL(svgUrl)

      const pngUrl = canvas.toDataURL('image/png')
      const a = document.createElement('a')
      a.href = pngUrl
      a.download = `thetafel-qr-${restaurantSlug}${suffix}.png`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
    } catch (err) {
      console.error('[share] QR download failed', err)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="space-y-2.5">
      <input
        id={`share-url-display${suffix}`}
        type="text"
        readOnly
        value={shareUrl}
        onFocus={(e) => e.currentTarget.select()}
        className={inputClasses(false, 'tf-num bg-paper text-[12.5px]')}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="accent"
          size="sm"
          icon={copied ? 'check' : 'copy'}
          onClick={copy}
          data-testid={`share-copy${suffix}`}
        >
          {copied ? labels.copied : labels.copy}
        </Button>
        <Button
          variant="outline"
          size="sm"
          icon="download"
          onClick={handleDownload}
          disabled={downloading}
          data-testid={`share-download-qr${suffix}`}
        >
          {downloading ? labels.downloading : labels.downloadQr}
        </Button>
      </div>
    </div>
  )
}
