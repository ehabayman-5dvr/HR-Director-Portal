import { Skeleton } from '@/components/ui/skeleton';

export default function CvDetailLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading candidate CV"
      className="flex min-h-[calc(100vh-64px)] flex-col bg-[var(--bg)]"
    >
      {/* Sub-header skeleton matching 64px top bar */}
      <div className="flex h-16 flex-none items-center justify-between border-b border-[var(--b)] bg-[var(--s)] px-5 sm:px-8">
        <div className="flex items-center gap-2.5">
          <Skeleton className="h-9 w-36" />
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-8 w-8" />
          <Skeleton className="h-4 w-16" rounded="sm" />
        </div>
        <Skeleton className="h-9 w-9" />
      </div>

      {/* Split workspace skeleton matching CVView.dc.html */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-wrap">
        <aside className="flex w-full flex-1 basis-[360px] flex-col gap-5 border-b border-[var(--b)] px-6 py-7 sm:px-8 lg:max-w-[440px] lg:border-b-0 lg:border-r">
          <div className="flex items-center gap-4">
            <Skeleton className="h-[60px] w-[60px] flex-none" rounded="lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-36" rounded="sm" />
            </div>
          </div>

          <div className="flex gap-2">
            <Skeleton className="h-11 flex-1 rounded-[10px]" />
            <Skeleton className="h-11 w-28 rounded-[10px]" />
            <Skeleton className="h-11 w-24 rounded-[10px]" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="rounded-xl border border-[var(--b)] bg-[var(--s2)] p-3.5"
              >
                <Skeleton className="h-3 w-20" rounded="sm" />
                <Skeleton className="mt-2.5 h-5 w-24" rounded="sm" />
                <Skeleton className="mt-1.5 h-3 w-16" rounded="sm" />
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-28" rounded="sm" />
              <Skeleton className="h-3.5 w-32" rounded="sm" />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-7 w-20" rounded="sm" />
              ))}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <Skeleton className="h-3.5 w-20" rounded="sm" />
            <Skeleton className="h-4 w-48" rounded="sm" />
            <Skeleton className="h-4 w-36" rounded="sm" />
            <Skeleton className="h-4 w-28" rounded="sm" />
          </div>
        </aside>

        <section className="flex min-w-0 flex-[999_1_560px] p-5 sm:p-6 lg:px-8 lg:pb-8 lg:pt-5">
          <div className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[var(--b)] bg-[var(--s3)]">
            <div className="flex items-center justify-between border-b border-[var(--b)] bg-[var(--s)] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-8 w-[26px]" rounded="sm" />
                <Skeleton className="h-4 w-44" rounded="sm" />
              </div>
              <Skeleton className="h-4 w-24" rounded="sm" />
            </div>

            <div className="flex flex-1 justify-center px-6 py-8">
              <div className="w-full max-w-[760px] space-y-6 rounded bg-[var(--s)] p-10 shadow-md">
                <div className="space-y-2.5">
                  <Skeleton className="h-8 w-56" />
                  <Skeleton className="h-4 w-40" rounded="sm" />
                  <Skeleton className="h-3.5 w-72" rounded="sm" />
                </div>
                <div className="space-y-3 pt-2">
                  <Skeleton className="h-3 w-24" rounded="sm" />
                  <Skeleton className="h-3.5 w-full" rounded="sm" />
                  <Skeleton className="h-3.5 w-11/12" rounded="sm" />
                  <Skeleton className="h-3.5 w-4/5" rounded="sm" />
                </div>
                <div className="space-y-3 pt-2">
                  <Skeleton className="h-3 w-28" rounded="sm" />
                  <Skeleton className="h-3.5 w-full" rounded="sm" />
                  <Skeleton className="h-3.5 w-10/12" rounded="sm" />
                  <Skeleton className="h-3.5 w-9/12" rounded="sm" />
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
