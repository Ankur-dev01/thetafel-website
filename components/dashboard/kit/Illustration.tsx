/**
 * Hand-drawn spot illustrations for empty and error states (redesign).
 * Drawn for Tafel in the brand palette with an ink line — no stock art,
 * no AI imagery. Decorative: always aria-hidden.
 */

export type IllustrationName = 'table' | 'plate' | 'receipt' | 'search' | 'unplugged'

const INK = '#101010'
const ORANGE = '#FF6E0D'
const PEACH = '#FFD5A7'
const OCHRE = '#F9DB50'
const CREAM = '#FFF6EC'
const AMBER = '#D48109'

const L = { stroke: INK, strokeWidth: 3, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

function Table() {
  return (
    <>
      <ellipse cx="120" cy="150" rx="96" ry="12" fill={PEACH} />
      <path d="M40 96h160" {...L} />
      <path d="M58 96l-8 52M182 96l8 52M78 96v40M162 96v40" {...L} />
      <ellipse cx="88" cy="88" rx="26" ry="7" fill={CREAM} {...L} />
      <path d="M120 90l10-46h14l10 46z" fill={ORANGE} {...L} />
      <path d="M128 70h18" {...L} />
      <path d="M174 88c0-8-4-16-4-24M182 88c0-8 4-12 2-20" {...L} fill="none" />
      <path d="M60 40l4 10M48 52l10 2M72 30l-1 10" stroke={AMBER} strokeWidth={3} strokeLinecap="round" />
      <circle cx="196" cy="40" r="10" fill={OCHRE} {...L} />
    </>
  )
}

function Plate() {
  return (
    <>
      <ellipse cx="120" cy="148" rx="92" ry="12" fill={PEACH} />
      <ellipse cx="120" cy="104" rx="66" ry="30" fill={CREAM} {...L} />
      <ellipse cx="120" cy="100" rx="40" ry="16" fill="none" {...L} />
      <path d="M36 70v56M30 70v14a6 6 0 0 0 12 0V70" {...L} fill="none" />
      <path d="M204 70c-8 6-10 20-10 30h10v26" {...L} fill="none" />
      <path d="M106 52c-4-6 4-10 0-18M122 52c-4-6 4-10 0-18M138 52c-4-6 4-10 0-18" stroke={ORANGE} strokeWidth={3} strokeLinecap="round" fill="none" />
    </>
  )
}

function Receipt() {
  return (
    <>
      <ellipse cx="120" cy="150" rx="84" ry="11" fill={PEACH} />
      <path d="M78 26h84v114l-14-9-14 9-14-9-14 9-14-9-14 9z" fill={CREAM} {...L} />
      <path d="M96 56h48M96 76h48M96 96h28" {...L} />
      <circle cx="176" cy="44" r="16" fill={OCHRE} {...L} />
      <path d="M170 44l5 5 8-9" {...L} fill="none" />
      <path d="M52 64l8 4M48 84h9M54 102l7-4" stroke={AMBER} strokeWidth={3} strokeLinecap="round" />
    </>
  )
}

function Search() {
  return (
    <>
      <ellipse cx="120" cy="150" rx="84" ry="11" fill={PEACH} />
      <circle cx="108" cy="80" r="40" fill={CREAM} {...L} />
      <path d="M137 109l34 34" stroke={INK} strokeWidth={9} strokeLinecap="round" />
      <path d="M137 109l34 34" stroke={ORANGE} strokeWidth={4} strokeLinecap="round" />
      <path d="M90 70c4-10 14-14 24-12" {...L} fill="none" />
      <circle cx="186" cy="46" r="8" fill={OCHRE} {...L} />
    </>
  )
}

function Unplugged() {
  return (
    <>
      <ellipse cx="120" cy="150" rx="90" ry="11" fill={PEACH} />
      <path d="M28 104h44a14 14 0 0 0 14-14V80h22v30H86" {...L} fill="none" />
      <rect x="104" y="70" width="18" height="50" rx="6" fill={ORANGE} {...L} />
      <rect x="140" y="70" width="18" height="50" rx="6" fill={OCHRE} {...L} />
      <path d="M158 84h14M158 106h14M172 95h40" {...L} />
      <path d="M128 60l4-12M132 128l4 12M134 95h-4" stroke={AMBER} strokeWidth={3} strokeLinecap="round" />
    </>
  )
}

const ART: Record<IllustrationName, () => React.ReactElement> = {
  table: Table,
  plate: Plate,
  receipt: Receipt,
  search: Search,
  unplugged: Unplugged,
}

export default function Illustration({
  name,
  width = 200,
  className,
}: {
  name: IllustrationName
  width?: number
  className?: string
}) {
  const Art = ART[name]
  return (
    <svg
      viewBox="0 0 240 170"
      width={width}
      height={Math.round((width * 170) / 240)}
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ display: 'block', flex: 'none' }}
    >
      <Art />
    </svg>
  )
}
