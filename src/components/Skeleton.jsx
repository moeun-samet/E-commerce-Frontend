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
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
        >
          <SkeletonBlock className="h-3.5 w-24" />
          <SkeletonBlock className="h-7 w-32" />
          <SkeletonBlock className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}
