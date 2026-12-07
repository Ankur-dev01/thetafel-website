// Re-mounts on every dashboard navigation, so each page settles in with a
// short rise (see .tf-page-in in globals.css; off for reduced motion).
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="tf-page-in">{children}</div>
}
