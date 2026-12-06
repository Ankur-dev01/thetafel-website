/**
 * Tafel dashboard icon set (redesign, Dec 2026).
 *
 * Hand-drawn for Tafel — no icon library (Brandbook: custom stroke SVG,
 * consistent stroke, no fills). One 24px grid, 1.75 stroke, round caps and
 * joins. Restaurant-specific shapes: a reserved sign for bookings, a cloche
 * for orders, a receipt for tabs.
 *
 * Usage: <Icon name="orders" size=20 /> — colour follows currentColor.
 * Decorative by default (aria-hidden); pass `label` when the icon is the
 * only thing that conveys meaning.
 */

export type IconName = 'alert' | 'arrow' | 'bag' | 'bell' | 'bookings' | 'brush' | 'camera' | 'card' | 'check' | 'chev' | 'chevL' | 'chevR' | 'chevUp' | 'clock' | 'close' | 'copy' | 'door' | 'download' | 'drag' | 'euro' | 'external' | 'eye' | 'eyeOff' | 'floor' | 'guests' | 'hours' | 'insights' | 'invoice' | 'leaf' | 'link' | 'logout' | 'mail' | 'menu' | 'mic' | 'minus' | 'more' | 'note' | 'orders' | 'pause' | 'pencil' | 'phone' | 'play' | 'plus' | 'qr' | 'refund' | 'search' | 'settings' | 'share' | 'shield' | 'star' | 'table' | 'tabs' | 'team' | 'today' | 'trash' | 'upload' | 'user'

const PATHS: Record<IconName, React.ReactElement> = {
  alert: (
    <><path d="M12 4.25 20.5 19H3.5z" /><path d="M12 10v4M12 16.75h.01" /></>
  ),
  arrow: (
    <><path d="M7.5 16.5l9-9M9.25 7.5h7.25v7.25" /></>
  ),
  bag: (
    <><path d="M5.5 8.5h13l-1 11.75h-11z" /><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" /></>
  ),
  bell: (
    <><path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 2h-14z" /><path d="M10 20.75h4" /></>
  ),
  bookings: (
    <><path d="M6.8 20.25 10.3 5.5h3.4l3.5 14.75" /><path d="M4.5 20.25h15" /><path d="M9.4 11.25h5.2" /><path d="M12 5.5V3.75" /></>
  ),
  brush: (
    <><path d="M14.5 4.5l5 5-7.5 7.5-5-5z" /><path d="M7 12l-2.5 2.5c-1 1-1 4 -.5 5.5 1.5.5 4.5.5 5.5-.5L12 17" /></>
  ),
  camera: (
    <><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.25L9.5 4.75h5L16.25 7h2.25A1.5 1.5 0 0 1 20 8.5v9.25a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.75z" /><circle cx="12" cy="13" r="3.5" /></>
  ),
  card: (
    <><rect x="3.5" y="6" width="17" height="12" rx="2.5" /><path d="M3.5 10h17M7 14.5h3" /></>
  ),
  check: (
    <><path d="M5.5 12.5l4 4 9-9" /></>
  ),
  chev: (
    <><path d="M7.5 10l4.5 4.5 4.5-4.5" /></>
  ),
  chevL: (
    <><path d="M14 7l-5 5 5 5" /></>
  ),
  chevR: (
    <><path d="M10 7l5 5-5 5" /></>
  ),
  chevUp: (
    <><path d="M7.5 14l4.5-4.5 4.5 4.5" /></>
  ),
  clock: (
    <><circle cx="12" cy="12" r="8.25" /><path d="M12 7.5V12l3 2" /></>
  ),
  close: (
    <><path d="M7 7l10 10M17 7 7 17" /></>
  ),
  copy: (
    <><rect x="8.5" y="8.5" width="11" height="11" rx="2.5" /><path d="M15.5 8.5V6.5a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" /></>
  ),
  door: (
    <><path d="M6 20.25V4.5h9v15.75" /><path d="M4 20.25h16" /><path d="M12.2 12.5h.01" /><path d="M15 6.5l3.5 1.5v12.25" /></>
  ),
  download: (
    <><path d="M12 4.5v11M7.5 11 12 15.5 16.5 11M5 19.5h14" /></>
  ),
  drag: (
    <><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" /></>
  ),
  euro: (
    <><path d="M17 6.8A6.5 6.5 0 1 0 17 17.2" /><path d="M4.5 10.5h8M4.5 13.5h8" /></>
  ),
  external: (
    <><path d="M13.5 4.5h6v6M19.5 4.5l-8 8M17 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 4 18.5v-10A1.5 1.5 0 0 1 5.5 7H10" /></>
  ),
  eye: (
    <><path d="M2.75 12S6 5.75 12 5.75 21.25 12 21.25 12 18 18.25 12 18.25 2.75 12 2.75 12z" /><circle cx="12" cy="12" r="3" /></>
  ),
  eyeOff: (
    <><path d="M4 4l16 16" /><path d="M9.9 6.1A9.8 9.8 0 0 1 12 5.75C18 5.75 21.25 12 21.25 12a16 16 0 0 1-2.6 3.4M6.4 7.6C4.1 9.2 2.75 12 2.75 12S6 18.25 12 18.25c1.5 0 2.9-.4 4.1-1" /></>
  ),
  floor: (
    <><rect x="3.75" y="3.75" width="16.5" height="16.5" rx="3" /><circle cx="9" cy="9" r="2" /><rect x="13" y="13" width="4" height="4" rx="1" /><path d="M14 7h3M7 14v3" /></>
  ),
  guests: (
    <><circle cx="9" cy="8.5" r="3.25" /><path d="M3.75 19.5c.6-3.2 2.7-5 5.25-5s4.65 1.8 5.25 5" /><path d="M15.2 5.6a3.1 3.1 0 0 1 0 5.8" /><path d="M17.2 14.8c1.6.6 2.7 2.2 3.05 4.7" /></>
  ),
  hours: (
    <><circle cx="12" cy="12" r="8.25" /><path d="M12 7.5V12h3.5" /></>
  ),
  insights: (
    <><path d="M4 20.25h16" /><rect x="5.5" y="11" width="3" height="6" rx="1.5" /><rect x="10.5" y="5.5" width="3" height="11.5" rx="1.5" /><rect x="15.5" y="13" width="3" height="4" rx="1.5" /></>
  ),
  invoice: (
    <><path d="M6.5 3.75h8l3 3v13.5h-11z" /><path d="M14.5 3.75v3h3M9 11h6M9 14.5h6M9 18h3" /></>
  ),
  leaf: (
    <><path d="M5 19c0-8 5-13 14-13 0 9-5 14-13 14" /><path d="M5 19l7-7" /></>
  ),
  link: (
    <><path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l3-3a3.5 3.5 0 0 0-5-5l-1 1" /><path d="M13.5 10.5a3.5 3.5 0 0 0-5 0l-3 3a3.5 3.5 0 0 0 5 5l1-1" /></>
  ),
  logout: (
    <><path d="M14 4.75H6.5v14.5H14" /><path d="M10.5 12h9.25M16.5 8.5 20 12l-3.5 3.5" /></>
  ),
  mail: (
    <><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M4.5 7l7.5 6 7.5-6" /></>
  ),
  menu: (
    <><path d="M12 6.5c-2-1.5-4.8-2-8.25-1.75v13.5c3.45-.25 6.25.25 8.25 1.75 2-1.5 4.8-2 8.25-1.75V4.75C16.8 4.5 14 5 12 6.5z" /><path d="M12 6.5V20" /></>
  ),
  mic: (
    <><rect x="9" y="3.75" width="6" height="10.5" rx="3" /><path d="M5.75 11.5a6.25 6.25 0 0 0 12.5 0M12 17.75v2.5" /></>
  ),
  minus: (
    <><path d="M5.5 12h13" /></>
  ),
  more: (
    <><path d="M5.75 12h.01M12 12h.01M18.25 12h.01" /></>
  ),
  note: (
    <><path d="M5 4.75h14v10.5l-4.5 4.5H5z" /><path d="M14.5 19.75v-4.5H19M8.5 9h7M8.5 12.5h4" /></>
  ),
  orders: (
    <><path d="M3.5 17.25h17" /><path d="M5.25 17.25a6.75 6.75 0 0 1 13.5 0" /><path d="M12 10.5V8.25M10.4 8.25h3.2" /><path d="M5 20.25h14" /></>
  ),
  pause: (
    <><path d="M9.5 6.5v11M14.5 6.5v11" /></>
  ),
  pencil: (
    <><path d="M5 19l1-4.25L15.5 5.25a2.1 2.1 0 0 1 3 3L9 17.75z" /><path d="M13.75 7l3 3" /></>
  ),
  phone: (
    <><path d="M7 4h3l1.5 4-2 1.25a9.5 9.5 0 0 0 5.25 5.25L16 12.5l4 1.5v3a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 2-2z" /></>
  ),
  play: (
    <><path d="M8 5.5v13l10-6.5z" /></>
  ),
  plus: (
    <><path d="M12 5.5v13M5.5 12h13" /></>
  ),
  qr: (
    <><rect x="4" y="4" width="6" height="6" rx="1.5" /><rect x="14" y="4" width="6" height="6" rx="1.5" /><rect x="4" y="14" width="6" height="6" rx="1.5" /><path d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17.5 20H20v-3" /></>
  ),
  refund: (
    <><path d="M9 7.5 5 11.5l4 4" /><path d="M5 11.5h9.5a4.5 4.5 0 0 1 0 9H12" /></>
  ),
  search: (
    <><circle cx="10.75" cy="10.75" r="6.25" /><path d="M15.5 15.5l4.25 4.25" /></>
  ),
  settings: (
    <><path d="M4 7h8.75M17.25 7H20M4 17h2.75M11.25 17H20" /><circle cx="15" cy="7" r="2.25" /><circle cx="9" cy="17" r="2.25" /></>
  ),
  share: (
    <><circle cx="12" cy="12" r="8.25" /><path d="M3.75 12h16.5" /><path d="M12 3.75c2.3 2.3 3.4 5 3.4 8.25s-1.1 5.95-3.4 8.25c-2.3-2.3-3.4-5-3.4-8.25S9.7 6.05 12 3.75z" /></>
  ),
  shield: (
    <><path d="M12 3.75 19 6.5v5.25c0 4.25-3 7.25-7 8.5-4-1.25-7-4.25-7-8.5V6.5z" /><path d="M9 12l2 2 4-4" /></>
  ),
  star: (
    <><path d="M12 4l2.4 5 5.35.6-4 3.65 1.1 5.25L12 15.9l-4.85 2.6 1.1-5.25-4-3.65L9.6 9z" /></>
  ),
  table: (
    <><path d="M3.75 9h16.5M7 9v10M17 9v10M7 14h10" /></>
  ),
  tabs: (
    <><path d="M6 3.75h12v16.5l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z" /><path d="M9 8.5h6M9 12h6M9 15.5h3.5" /></>
  ),
  team: (
    <><circle cx="12" cy="8" r="3" /><path d="M6.5 19.5c.6-3.2 2.7-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="5.5" cy="10" r="2" /><circle cx="18.5" cy="10" r="2" /></>
  ),
  today: (
    <><rect x="3.75" y="5.25" width="16.5" height="15" rx="3.5" /><path d="M3.75 10h16.5M8.25 3.25v3.5M15.75 3.25v3.5" /><circle cx="12" cy="15" r="1.6" /></>
  ),
  trash: (
    <><path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12.25h9l1-12.25M10.25 10.5v5.5M13.75 10.5v5.5" /></>
  ),
  upload: (
    <><path d="M12 15.5v-11M7.5 9 12 4.5 16.5 9M5 19.5h14" /></>
  ),
  user: (
    <><circle cx="12" cy="8.5" r="3.5" /><path d="M5.5 20c.8-3.8 3.4-6 6.5-6s5.7 2.2 6.5 6" /></>
  ),
}

export const ICON_NAMES = Object.keys(PATHS) as IconName[]

type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'name'> & {
  name: IconName
  size?: number
  strokeWidth?: number
  label?: string
}

export default function Icon({ name, size = 20, strokeWidth = 1.75, label, style, ...rest }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      style={{ flex: 'none', display: 'block', ...style }}
      {...rest}
    >
      {PATHS[name]}
    </svg>
  )
}
