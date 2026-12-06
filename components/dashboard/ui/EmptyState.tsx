/**
 * EmptyState (redesign) — white rounded block with an optional hand-drawn
 * illustration, condensed Archivo heading, Jost body and one action.
 * An empty screen is an invitation to act.
 */

type EmptyStateProps = {
  illustration?: React.ReactNode;
  heading: string;
  body?: string;
  action?: React.ReactNode;
};

export default function EmptyState({
  illustration,
  heading,
  body,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center rounded-block bg-paper px-6 py-10 text-center">
      {illustration && <div className="mb-5 text-ink">{illustration}</div>}
      <h2 className="tf-display text-[30px] text-ink md:text-[36px]">{heading}</h2>
      {body && <p className="mt-3 max-w-[420px] text-[15px] leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
