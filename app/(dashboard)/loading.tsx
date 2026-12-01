// app/(dashboard)/loading.tsx
export default function DashboardLoading() {
  return (
    <div className="space-y-6 p-6 animate-pulse">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-2">
          <div className="h-7 w-64 rounded-lg bg-white/[0.06]" />
          <div className="h-3.5 w-80 rounded bg-white/[0.04]" />
        </div>
        <div className="h-10 w-44 rounded-lg bg-white/[0.05]" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="glass-card rounded-xl p-4 h-24 bg-white/[0.03]" />
        ))}
      </div>

      <div className="glass-card rounded-2xl p-5 space-y-4">
        <div className="h-10 w-full rounded-lg bg-white/[0.04]" />
        <div className="space-y-2.5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-12 w-full rounded-lg bg-white/[0.03]" />
          ))}
        </div>
      </div>
    </div>
  )
}
