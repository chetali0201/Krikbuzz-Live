export default function BrandLogo({ size = 32, showText = true }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Outer broadcast signal arcs */}
        <path
          d="M9.5 11.5C6.7 14.3 5.5 17.1 5.5 20C5.5 22.9 6.7 25.7 9.5 28.5"
          stroke="#10b981"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M30.5 11.5C33.3 14.3 34.5 17.1 34.5 20C34.5 22.9 33.3 25.7 30.5 28.5"
          stroke="#3b82f6"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Core cricket ball */}
        <circle cx="20" cy="20" r="10.5" fill="#0f1d38" stroke="#3b82f6" strokeWidth="2.2" />
        {/* Cricket seam curve */}
        <path
          d="M13.6 13.8C18.5 16.4 21.5 23.6 26.4 26.2"
          stroke="#10b981"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeDasharray="2.2 2.2"
        />
        <path
          d="M15.6 11.8C20.2 14.5 23.2 21.5 27.6 24.1"
          stroke="#e2e8f0"
          strokeWidth="1.1"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle cx="20" cy="20" r="1.8" fill="#10b981" />
      </svg>
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-[15px] font-bold tracking-tight text-slate-100">
            Krikbuzz <span className="text-emerald-400">Live</span>
          </span>
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400 mt-0.5">
            Match Centre
          </span>
        </div>
      )}
    </div>
  );
}
