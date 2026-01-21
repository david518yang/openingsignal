"use client";

export default function StatsSection() {
  const stats = [
    { value: "500+", label: "Leads tracked" },
    { value: "4x", label: "Faster discovery" },
    { value: "85%", label: "First contact rate" },
  ];

  return (
    <section className="py-10 px-4 sm:px-8 border-y border-slate-300/50">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-center gap-6 sm:gap-8 md:gap-16">
          {stats.map((stat, index) => (
            <div key={index} className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-slate-900 font-mono">
                {stat.value}
              </div>
              <div className="text-slate-500 text-xs sm:text-sm mt-1">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
