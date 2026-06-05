import {
  Leaf, BarChart3, FileText, IndianRupee, Warehouse, Sparkles,
} from "lucide-react";

const highlights = [
  { icon: BarChart3, label: "Live dashboard", desc: "KPIs & aging at a glance" },
  { icon: FileText, label: "GST billing", desc: "Invoices, quotes & challans" },
  { icon: IndianRupee, label: "Collections", desc: "FIFO payments & ledger" },
  { icon: Warehouse, label: "Inventory", desc: "Stock, PO & production" },
];

export function AuthSplitLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen overflow-hidden bg-background">
      {/* Ambient background on form side */}
      <div className="pointer-events-none absolute inset-0 auth-form-bg lg:left-1/2" aria-hidden />

      {/* Brand panel */}
      <div className="relative hidden w-[52%] flex-col justify-between overflow-hidden lg:flex">
        <div className="absolute inset-0 auth-brand-mesh" />
        <div className="absolute inset-0 auth-brand-grid opacity-40" />
        <div className="auth-orb auth-orb-1" aria-hidden />
        <div className="auth-orb auth-orb-2" aria-hidden />
        <div className="auth-orb auth-orb-3" aria-hidden />

        <div className="relative z-10 flex flex-col justify-between p-12 xl:p-14 h-full">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur-md shadow-lg">
              <Leaf className="h-6 w-6 text-white" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-lg font-semibold tracking-tight text-white">Tanay Agro</p>
              <p className="text-xs font-medium text-violet-200/90 tracking-wide uppercase">
                Business Management
              </p>
            </div>
          </div>

          <div className="max-w-lg">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-violet-100 ring-1 ring-white/15 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5 text-amber-200" />
              Agronics IMS · Demo by Advora Labs
            </div>
            <h2 className="text-[2.35rem] font-bold leading-[1.15] tracking-tight text-white xl:text-[2.65rem]">
              Run your entire agronics operation from one place
            </h2>
            <p className="mt-5 text-base leading-relaxed text-violet-100/85">
              Dealers, GST invoices, payments, inventory, purchases, and reports — built for
              manufacturing distributors who need clarity, not clutter.
            </p>

            <div className="mt-10 grid grid-cols-2 gap-3">
              {highlights.map(({ icon: Icon, label, desc }) => (
                <div
                  key={label}
                  className="group rounded-xl bg-white/[0.08] p-4 ring-1 ring-white/10 backdrop-blur-md transition-colors hover:bg-white/[0.12]"
                >
                  <div className="mb-2.5 flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 ring-1 ring-white/20">
                    <Icon className="h-4 w-4 text-white" />
                  </div>
                  <p className="text-sm font-semibold text-white">{label}</p>
                  <p className="mt-0.5 text-xs text-violet-200/70">{desc}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-violet-200/60">
            <span>© Tanay Agro Industries</span>
            <span className="rounded-md bg-white/10 px-2 py-1 ring-1 ring-white/10">v1.0 Demo</span>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="relative flex w-full flex-col justify-center px-6 py-10 sm:px-10 lg:w-[48%] lg:px-14 xl:px-20">
        <div className="mx-auto w-full max-w-[420px] auth-form-enter">{children}</div>
      </div>
    </div>
  );
}
