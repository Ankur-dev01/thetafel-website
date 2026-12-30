'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import Button, { buttonClasses } from '@/components/dashboard/kit/Button';
import Icon from '@/components/dashboard/kit/Icon';
import Pill from '@/components/dashboard/kit/Pill';
import TableQrModal, { type TableQrModalTable } from './TableQrModal';

export type TableQrItem = TableQrModalTable & { hasCode: boolean };

/**
 * Settings > QR: every table's QR code, grouped by area. A tile shows a small
 * preview; tapping it opens the big code with download and print. "Download
 * all" gets one ZIP with a print-ready PNG per table.
 */
export default function TableQrSection({
  tables,
  initialTableId,
}: {
  tables: TableQrItem[];
  initialTableId?: string | null;
}) {
  const t = useTranslations('dashboard.settings.qr.codes');
  const [openId, setOpenId] = useState<string | null>(() =>
    initialTableId && tables.some((x) => x.id === initialTableId && x.hasCode) ? initialTableId : null,
  );
  const open = tables.find((x) => x.id === openId) ?? null;

  const groups = useMemo(() => {
    const out: { zone: string | null; items: TableQrItem[] }[] = [];
    for (const table of tables) {
      const last = out[out.length - 1];
      if (last && last.zone === table.zoneName) last.items.push(table);
      else out.push({ zone: table.zoneName, items: [table] });
    }
    return out;
  }, [tables]);

  const anyCode = tables.some((x) => x.hasCode);
  const missing = tables.filter((x) => !x.hasCode).length;

  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [createFailed, setCreateFailed] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const busy = creating || refreshing;

  async function createCodes() {
    setCreating(true);
    setCreateFailed(false);
    try {
      const res = await fetch('/api/dashboard/qr/generate', { method: 'POST' });
      if (!res.ok) throw new Error('generate_failed');
      startRefresh(() => router.refresh());
    } catch {
      setCreateFailed(true);
    } finally {
      setCreating(false);
    }
  }
  const showZoneHeadings = groups.length > 1 || (groups[0]?.zone ?? null) !== null;

  return (
    <section className="mb-4 rounded-block bg-paper p-5 md:p-7" data-testid="qr-codes-section">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-[440px]">
          <h2 className="tf-display text-[28px] leading-none text-ink md:text-[34px]">{t('sectionTitle')}</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-muted">{t('description')}</p>
        </div>
        {anyCode && (
          <a
            href="/api/dashboard/qr/all"
            download
            className={buttonClasses({ variant: 'accent', size: 'md', className: 'shrink-0' })}
            data-testid="qr-codes-download-all"
          >
            <Icon name="download" size={18} />
            {t('downloadAll')}
          </a>
        )}
      </div>

      {missing > 0 && (
        <div
          className="mt-5 flex flex-col gap-3 rounded-row bg-sheet p-4 sm:flex-row sm:items-center sm:justify-between"
          data-testid="qr-codes-missing"
        >
          <div>
            <p className="text-[14px] leading-relaxed text-ink">{t('missing', { count: missing })}</p>
            {createFailed && (
              <p role="alert" className="mt-1 text-[14px] text-danger">
                {t('createFailed')}
              </p>
            )}
          </div>
          <Button
            type="button"
            onClick={() => void createCodes()}
            disabled={busy}
            className="shrink-0"
            data-testid="qr-codes-create"
          >
            {busy ? t('creating') : t('create')}
          </Button>
        </div>
      )}

      {tables.length === 0 ? (
        <p className="mt-5 rounded-row bg-sheet px-4 py-3 text-[14px] text-muted" data-testid="qr-codes-empty">
          {t('empty')}
        </p>
      ) : (
        groups.map((group) => (
          <div key={group.zone ?? '_'} className="mt-6">
            {showZoneHeadings && group.zone && (
              <h3 className="mb-2.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">{group.zone}</h3>
            )}
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {group.items.map((table) => (
                <li key={table.id}>
                  <button
                    type="button"
                    onClick={() => table.hasCode && setOpenId(table.id)}
                    disabled={!table.hasCode}
                    className="tafel-tap group flex w-full flex-col items-stretch rounded-row bg-sheet p-3 text-left transition-transform enabled:hover:-translate-y-0.5 disabled:cursor-default"
                    data-testid={`qr-code-tile-${table.id}`}
                    aria-label={t('openAria', { table: table.label })}
                  >
                    <span className="block aspect-square w-full overflow-hidden rounded-[16px] bg-white p-2">
                      {table.hasCode ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/dashboard/qr/table/${table.id}?size=320`}
                          alt=""
                          loading="lazy"
                          width={320}
                          height={358}
                          className="h-full w-full object-contain object-top"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center px-2 text-center text-[12px] text-muted">
                          {t('noCode')}
                        </span>
                      )}
                    </span>
                    <span className="mt-3 flex items-center justify-between gap-2">
                      <span className="truncate text-[16px] font-semibold text-ink">{table.label}</span>
                      {table.hasCode && (
                        <span
                          className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-ink/10 transition-colors group-hover:bg-ink group-hover:text-sheet"
                          aria-hidden="true"
                        >
                          <Icon name="chev" size={14} />
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5">
                      {table.isQrEnabled ? (
                        <Pill tone="done" size="sm">{t('statusOn')}</Pill>
                      ) : (
                        <Pill tone="neutral" size="sm">{t('statusOffShort')}</Pill>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      {open && <TableQrModal table={open} onClose={() => setOpenId(null)} />}
    </section>
  );
}
