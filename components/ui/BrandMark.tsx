import Link from "next/link";

type BrandMarkProps = {
  href?: string;
  compact?: boolean;
  light?: boolean;
};

export default function BrandMark({
  href = "/",
  compact = false,
  light = false,
}: BrandMarkProps) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-3"
      aria-label="Asogli Hall"
    >
      <div
        className={[
          "relative grid shrink-0 place-items-center overflow-hidden rounded-2xl",
          "h-11 w-11 shadow-sm transition-transform duration-200",
          "group-hover:scale-[1.03]",
          light ? "bg-white" : "bg-[#173f35]",
        ].join(" ")}
      >
        <div
          className={[
            "absolute inset-0",
            light
              ? "bg-gradient-to-br from-[#f8f2df] to-white"
              : "bg-gradient-to-br from-[#215b4c] to-[#102e27]",
          ].join(" ")}
        />

        <svg
          viewBox="0 0 48 48"
          className="relative h-7 w-7"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M8 21.5 24 9l16 12.5v16a2.5 2.5 0 0 1-2.5 2.5h-27A2.5 2.5 0 0 1 8 37.5v-16Z"
            stroke={light ? "#173f35" : "#ffffff"}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M15 39V24h18v15"
            stroke={light ? "#173f35" : "#ffffff"}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M20 39V29h8v10"
            stroke={light ? "#c8a951" : "#c8a951"}
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path
            d="M5 22.5 24 7l19 15.5"
            stroke="#c8a951"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {!compact && (
        <div className="leading-none">
          <div
            className={[
              "text-[15px] font-bold tracking-tight",
              light ? "text-white" : "text-[#173f35]",
            ].join(" ")}
          >
            Asogli Hall
          </div>

          <div
            className={[
              "mt-1 text-[10px] font-medium uppercase tracking-[0.18em]",
              light ? "text-white/65" : "text-slate-500",
            ].join(" ")}
          >
            Accommodation
          </div>
        </div>
      )}
    </Link>
  );
}