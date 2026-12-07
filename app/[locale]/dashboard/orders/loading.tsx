import PageSkeleton from '@/components/dashboard/ui/PageSkeleton'

// Shown instantly on navigation while the server renders the page.
export default function Loading() {
  return <PageSkeleton variant="grid" />
}
