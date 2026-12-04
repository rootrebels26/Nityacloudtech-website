export default function Loading() {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#020617] overflow-hidden">
      <div className="absolute h-[280px] w-[280px] rounded-full bg-cyan-500/20 blur-[100px]" />
      <div className="absolute top-[20%] right-[18%] h-[220px] w-[220px] rounded-full bg-blue-500/20 blur-[100px]" />
      <div className="absolute bottom-[18%] left-[18%] h-[180px] w-[180px] rounded-full bg-indigo-500/20 blur-[90px]" />

      <div className="relative flex flex-col items-center gap-5">
        <div className="relative flex h-16 w-16 items-center justify-center">
          <div className="absolute h-16 w-16 rounded-full border border-white/10" />
          <div className="absolute h-16 w-16 animate-spin rounded-full border-2 border-transparent border-t-cyan-400 border-r-blue-400" />
          <div className="h-7 w-7 rounded-full bg-white/90 shadow-[0_0_30px_rgba(255,255,255,0.35)]" />
        </div>

        <div className="text-center">
          <h2 className="text-lg font-semibold tracking-[0.25em] text-white">
            NITYA CLOUDTECH
          </h2>
          <p className="mt-2 text-sm text-white/60">
            Loading...
          </p>
        </div>

        <div className="h-[3px] w-40 overflow-hidden rounded-full bg-white/10">
          <div className="h-full w-full animate-pulse bg-gradient-to-r from-cyan-400 via-blue-400 to-indigo-400" />
        </div>
      </div>
    </div>
  );
}