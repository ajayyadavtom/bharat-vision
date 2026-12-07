"use client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const handleHardReload = async () => {
    try {
      if ("caches" in window) {
        const names = await caches.keys();
        await Promise.all(names.map((n) => caches.delete(n)));
      }
      if ("serviceWorker" in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
    } catch {}
    window.location.href = "/login";
  };

  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-white flex flex-col items-center justify-center p-6 text-center font-sans">
        <div className="max-w-sm w-full bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl">
          <h2 className="text-xl font-black mb-2">Bharat Vision Recovery</h2>
          <p className="text-xs text-slate-400 mb-5">
            {error?.message || "Something interrupted loading the app."}
          </p>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => reset()}
              className="w-full py-3 rounded-2xl bg-emerald-600 text-white font-black text-xs cursor-pointer"
            >
              Reload View
            </button>
            <button
              type="button"
              onClick={handleHardReload}
              className="w-full py-3 rounded-2xl bg-slate-800 text-slate-200 font-bold text-xs cursor-pointer"
            >
              Reset Cache &amp; Go to Login
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
