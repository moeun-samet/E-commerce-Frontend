export function SkeletonBlock({ className = "" }) {
  return <div className={`skeleton-shimmer rounded-xl ${className}`} />;
}

export function TableSkeletonRows({ rows = 6, columns = 6 }) {
  return Array.from({ length: rows }).map((_, rowIdx) => (
    <tr key={rowIdx} className="border-b border-slate-100 dark:border-slate-800/70">
      {Array.from({ length: columns }).map((__, colIdx) => (
        <td key={colIdx} className="py-3.5 px-4">
          <SkeletonBlock
            className={`h-3.5 ${
              colIdx === 0 ? "w-36" : colIdx === columns - 1 ? "w-24" : "w-20"
            }`}
          />
        </td>
      ))}
    </tr>
  ));
}

export function DashboardCardsSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3 shadow-sm"
        >
          <div className="flex items-center justify-between">
            <SkeletonBlock className="h-3 w-24" />
            <SkeletonBlock className="h-7 w-7 rounded-lg" />
          </div>
          <SkeletonBlock className="h-7 w-28" />
          <SkeletonBlock className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm"
        >
          <SkeletonBlock className="h-44 w-full rounded-none" />
          <div className="p-4 space-y-3">
            <SkeletonBlock className="h-4 w-3/4" />
            <SkeletonBlock className="h-3 w-full" />
            <div className="flex items-center justify-between pt-2">
              <SkeletonBlock className="h-5 w-16" />
              <SkeletonBlock className="h-5 w-14" />
            </div>
            <SkeletonBlock className="h-9 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListCardsSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-3 shadow-sm"
        >
          <div className="flex items-center gap-3">
            <SkeletonBlock className="h-10 w-10 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-2/3" />
              <SkeletonBlock className="h-3 w-1/2" />
            </div>
          </div>
          <SkeletonBlock className="h-3 w-full" />
          <div className="flex justify-between pt-1">
            <SkeletonBlock className="h-6 w-20 rounded-full" />
            <SkeletonBlock className="h-7 w-16 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
