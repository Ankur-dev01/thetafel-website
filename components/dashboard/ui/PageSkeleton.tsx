/**
 * PageSkeleton — what a dashboard page shows the instant a link is clicked,
 * while the server prepares the real page (rendered by the route's
 * loading.tsx). Without it a click gave no feedback at all until every
 * query had finished, which is what made the dashboard feel slow.
 *
 * `variant` picks a rough shape so the jump to the real page is small:
 *   - grid:  page title + a row of tiles + cards (Today, Orders, Settings hub)
 *   - form:  page title + stacked form cards (settings sub-pages)
 */

type PageSkeletonProps = {
  variant?: 'grid' | 'form';
};

function Bone({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`tf-bone ${className}`} />;
}

export default function PageSkeleton({ variant = 'grid' }: PageSkeletonProps) {
  return (
    <div role="status" aria-busy="true" className="pt-6 md:pt-8" data-testid="page-skeleton">
      <span className="sr-only">Laden… / Loading…</span>

      {variant === 'form' ? (
        <>
          <Bone className="h-4 w-36 rounded-full" />
          <Bone className="mt-5 h-14 w-64 rounded-[14px] md:h-16" />
          <Bone className="mt-4 h-4 w-80 max-w-full rounded-full" />
          <div className="mt-8 flex max-w-[760px] flex-col gap-4">
            <Bone className="h-[220px] rounded-block" />
            <Bone className="h-[180px] rounded-block" />
            <Bone className="h-[140px] rounded-block" />
          </div>
        </>
      ) : (
        <>
          <Bone className="h-14 w-60 rounded-[14px] md:h-16" />
          <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Bone className="h-[132px] rounded-block" />
            <Bone className="h-[132px] rounded-block" />
            <Bone className="h-[132px] rounded-block" />
            <Bone className="h-[132px] rounded-block" />
          </div>
          <div className="mt-4 grid gap-3 xl:grid-cols-[2fr_1fr]">
            <Bone className="h-[360px] rounded-block" />
            <Bone className="hidden h-[360px] rounded-block xl:block" />
          </div>
        </>
      )}
    </div>
  );
}
