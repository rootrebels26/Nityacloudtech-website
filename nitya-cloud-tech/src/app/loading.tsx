export default function Loading() {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden bg-[#FAF8FF] text-[#111111] y2k-artboard-grid">
      <div className="relative flex flex-col items-center gap-5 rounded-2xl border-2 border-[#111111] bg-white px-10 py-8 shadow-[6px_6px_0_#C9B3FF]">
        <div className="relative flex h-14 w-14 items-center justify-center">
          <div className="absolute h-14 w-14 rounded-full border-2 border-[#111111]/15" />
          <div className="absolute h-14 w-14 animate-spin rounded-full border-2 border-transparent border-t-[#111111] border-r-[#7CFF00]" />
          <div className="h-6 w-6 rounded-full border-[1.5px] border-[#111111] bg-[#7CFF00]" />
        </div>

        <div className="text-center">
          <h2 className="font-jakarta text-lg font-extrabold tracking-[0.2em] text-[#111111]">
            NITYA CLOUDTECH
          </h2>
          <p className="font-y2k-mono mt-1.5 text-xs font-semibold text-[#4A4A5A]">
            Loading...
          </p>
        </div>

        <div className="h-2 w-40 overflow-hidden rounded-full border border-[#111111] bg-[#FAF8FF]">
          <div className="h-full w-full animate-pulse bg-[#7CFF00]" />
        </div>
      </div>
    </div>
  );
}