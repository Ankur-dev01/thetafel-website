'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import Modal from '@/components/dashboard/ui/Modal';
import { buttonClasses } from '@/components/dashboard/kit/Button';
import Icon from '@/components/dashboard/kit/Icon';
import Pill from '@/components/dashboard/kit/Pill';

export type TableQrModalTable = {
  id: string;
  label: string;
  zoneName: string | null;
  isQrEnabled: boolean;
};

/**
 * One table's QR code, big enough to scan from the screen, with a print-ready
 * PNG download and a print button. The image comes from
 * /api/dashboard/qr/table/{id} (drawn on demand from the table's link).
 * Used on Settings > QR and from a table row in the floor plan.
 */
export default function TableQrModal({ table, onClose }: { table: TableQrModalTable; onClose: () => void }) {
  const t = useTranslations('dashboard.settings.qr.codes');
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const base = `/api/dashboard/qr/table/${table.id}`;
  const previewSrc = `${base}?size=640`;
  const downloadHref = `${base}?download=1`;

  function print() {
    const w = window.open('', '_blank', 'width=720,height=900');
    if (!w) return;
    const title = t('modalTitle', { table: table.label });
    w.document.write(
      `<!doctype html><html><head><title>${title.replace(/</g, '&lt;')}</title>` +
        '<style>html,body{margin:0;height:100%}body{display:flex;align-items:center;justify-content:center}' +
        'img{width:12cm;max-width:90vw;height:auto}@page{margin:1.5cm}</style></head>' +
        `<body><img src="${window.location.origin}${base}" alt=""></body></html>`,
    );
    w.document.close();
    const img = w.document.querySelector('img');
    const go = () => {
      w.focus();
      w.print();
    };
    if (img && !img.complete) img.addEventListener('load', go, { once: true });
    else go();
  }

  return (
    <Modal
      title={t('modalTitle', { table: table.label })}
      kicker={table.zoneName ?? undefined}
      onClose={onClose}
      size="sm"
      testId="table-qr-modal"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={print}
            disabled={failed}
            className={buttonClasses({ variant: 'outline', size: 'md', className: 'disabled:opacity-50' })}
            data-testid="table-qr-print"
          >
            {t('print')}
          </button>
          <a
            href={downloadHref}
            download
            aria-disabled={failed}
            className={buttonClasses({ variant: 'primary', size: 'md', className: failed ? 'pointer-events-none opacity-50' : '' })}
            data-testid="table-qr-download"
          >
            <Icon name="download" size={18} />
            {t('downloadPng')}
          </a>
        </div>
      }
    >
      <div className="flex flex-col items-center">
        <div className="relative w-full max-w-[320px] overflow-hidden rounded-[24px] bg-white p-3">
          {!failed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewSrc}
              alt={t('imageAlt', { table: table.label })}
              width={640}
              height={715}
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={`h-auto w-full transition-opacity ${loaded ? 'opacity-100' : 'opacity-0'}`}
              data-testid="table-qr-image"
            />
          ) : (
            <p className="px-4 py-16 text-center text-[14px] text-muted">{t('loadFailed')}</p>
          )}
          {!loaded && !failed && (
            <span className="absolute inset-0 flex items-center justify-center text-[13px] text-muted">{t('loading')}</span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {table.isQrEnabled ? (
            <Pill tone="done" size="sm">{t('statusOn')}</Pill>
          ) : (
            <Pill tone="attention" size="sm">{t('statusOff')}</Pill>
          )}
        </div>
        <p className="mt-2 max-w-[360px] text-center text-[13px] leading-relaxed text-muted">
          {table.isQrEnabled ? t('helpOn') : t('helpOff')}
        </p>
      </div>
    </Modal>
  );
}
