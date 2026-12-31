import { Link } from "@tanstack/react-router";
import { Heart, ShoppingCart } from "lucide-react";
import type { CSSProperties } from "react";

const PORTRAIT_CUTOUT = "/images/hero-portrait-cutout.webp";

const SCRIPT_FONT = "'Lobster', 'Brush Script MT', cursive";
const HAND_FONT = "'Kalam', 'Comic Sans MS', cursive";

// White outline + soft drop shadow, like a sticker title.
const outlinedText = (outline: number, shadow: string): CSSProperties => {
  const o = outline;
  return {
    fontFamily: SCRIPT_FONT,
    textShadow: [
      `${o}px 0 0 #fff`,
      `-${o}px 0 0 #fff`,
      `0 ${o}px 0 #fff`,
      `0 -${o}px 0 #fff`,
      `${o * 0.7}px ${o * 0.7}px 0 #fff`,
      `-${o * 0.7}px ${o * 0.7}px 0 #fff`,
      `${o * 0.7}px -${o * 0.7}px 0 #fff`,
      `-${o * 0.7}px -${o * 0.7}px 0 #fff`,
      shadow,
    ].join(", "),
  };
};

/* ------------------------------------------------------------------ */
/* SVG decorations                                                     */
/* ------------------------------------------------------------------ */

function SharedDefs() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        <radialGradient id="rp-petal-outer" cx="50%" cy="80%" r="80%">
          <stop offset="0%" stopColor="#f06b9b" />
          <stop offset="55%" stopColor="#f7a3c2" />
          <stop offset="100%" stopColor="#fde1ec" />
        </radialGradient>
        <radialGradient id="rp-petal-mid" cx="50%" cy="85%" r="80%">
          <stop offset="0%" stopColor="#e0487f" />
          <stop offset="60%" stopColor="#f48fb4" />
          <stop offset="100%" stopColor="#fbcfe0" />
        </radialGradient>
        <radialGradient id="rp-rose-core" cx="50%" cy="50%" r="60%">
          <stop offset="0%" stopColor="#c2185b" />
          <stop offset="100%" stopColor="#f06292" />
        </radialGradient>
        <linearGradient id="rp-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#9ccc7a" />
          <stop offset="100%" stopColor="#4f8a3e" />
        </linearGradient>
        <linearGradient id="rp-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff1a8" />
          <stop offset="45%" stopColor="#f2c14e" />
          <stop offset="100%" stopColor="#b9801f" />
        </linearGradient>
        <radialGradient id="rp-pearl" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#f3ece4" />
          <stop offset="100%" stopColor="#cdbfb1" />
        </radialGradient>
        <linearGradient id="rp-wing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f9a8d4" />
          <stop offset="60%" stopColor="#e3468f" />
          <stop offset="100%" stopColor="#a3135a" />
        </linearGradient>
        <linearGradient id="rp-button" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f0418c" />
          <stop offset="100%" stopColor="#a50f52" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Rose({
  x,
  y,
  r = 1,
  rotate = 0,
}: {
  x: number;
  y: number;
  r?: number;
  rotate?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${r})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={`o${a}`}
          cx="0"
          cy="-25"
          rx="27"
          ry="30"
          transform={`rotate(${a})`}
          fill="url(#rp-petal-outer)"
          stroke="#ec7fa8"
          strokeWidth="0.8"
        />
      ))}
      {[36, 108, 180, 252, 324].map((a) => (
        <ellipse
          key={`m${a}`}
          cx="0"
          cy="-14"
          rx="19"
          ry="21"
          transform={`rotate(${a})`}
          fill="url(#rp-petal-mid)"
          stroke="#e06a98"
          strokeWidth="0.8"
        />
      ))}
      <circle r="15" fill="url(#rp-rose-core)" />
      <path
        d="M-9 3 C-10 -10 11 -11 10 2 C9 10 -5 10 -5 1 C-5 -5 4 -5 4 0"
        fill="none"
        stroke="#fbd0e1"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </g>
  );
}

function Leaf({
  x,
  y,
  rotate = 0,
  s = 1,
}: {
  x: number;
  y: number;
  rotate?: number;
  s?: number;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${s})`}>
      <path
        d="M0 0 C14 -13 40 -12 56 0 C40 12 14 13 0 0Z"
        fill="url(#rp-leaf)"
      />
      <path d="M3 0 L50 0" stroke="#3f7531" strokeWidth="1" opacity="0.6" />
    </g>
  );
}

function Blossom({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse
          key={a}
          cx="0"
          cy="-4"
          rx="3"
          ry="4.2"
          transform={`rotate(${a})`}
          fill="#fff"
          opacity="0.95"
        />
      ))}
      <circle r="1.6" fill="#f6b8cf" />
    </g>
  );
}

function RoseClusterTop({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 230"
      className={`pointer-events-none absolute ${className}`}
    >
      <Leaf x={60} y={150} rotate={110} s={1.1} />
      <Leaf x={150} y={70} rotate={20} s={1} />
      <Leaf x={120} y={140} rotate={60} s={0.9} />
      <Leaf x={30} y={120} rotate={150} s={0.9} />
      <Blossom x={160} y={40} s={1.3} />
      <Blossom x={180} y={60} s={1} />
      <Blossom x={150} y={120} s={1.1} />
      <Blossom x={100} y={170} s={1} />
      <Rose x={60} y={60} r={1.2} rotate={10} />
      <Rose x={120} y={20} r={0.8} rotate={-20} />
      <Rose x={95} y={125} r={0.85} rotate={30} />
    </svg>
  );
}

function RoseClusterBottom({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 300"
      className={`pointer-events-none absolute ${className}`}
    >
      <Leaf x={40} y={40} rotate={-70} s={1} />
      <Leaf x={90} y={110} rotate={-30} s={1} />
      <Leaf x={100} y={240} rotate={20} s={1} />
      <Leaf x={40} y={260} rotate={70} s={0.9} />
      <Blossom x={70} y={30} s={1.2} />
      <Blossom x={110} y={70} s={1} />
      <Blossom x={120} y={200} s={1.2} />
      <Blossom x={80} y={280} s={1} />
      <Rose x={70} y={90} r={0.55} rotate={-10} />
      <Rose x={40} y={180} r={1.25} rotate={15} />
      <Rose x={50} y={275} r={0.75} rotate={-25} />
    </svg>
  );
}

function Necklaces({ className }: { className: string }) {
  const chain = (x1: number, x2: number, len: number) =>
    `M${x1} 0 Q${(x1 + x2) / 2} ${len * 0.6} ${x2} ${len}`;
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 260 220"
      className={`pointer-events-none absolute ${className}`}
    >
      {/* leaves at the top */}
      <Leaf x={10} y={30} rotate={-20} s={0.8} />
      <Leaf x={70} y={10} rotate={30} s={0.7} />
      <Leaf x={190} y={18} rotate={-10} s={0.7} />
      {/* chain 1 + pearl drop */}
      <path
        d={chain(60, 62, 120)}
        stroke="url(#rp-gold)"
        strokeWidth="2.4"
        strokeDasharray="3 2"
        fill="none"
      />
      <circle cx="62" cy="124" r="5" fill="url(#rp-gold)" />
      <circle cx="62" cy="142" r="12" fill="url(#rp-pearl)" />
      {/* chain 2 + pearl drop */}
      <path
        d={chain(115, 117, 120)}
        stroke="url(#rp-gold)"
        strokeWidth="2.4"
        strokeDasharray="3 2"
        fill="none"
      />
      <circle cx="117" cy="124" r="5" fill="url(#rp-gold)" />
      <circle cx="117" cy="142" r="12" fill="url(#rp-pearl)" />
      {/* long V necklace with flower pendant */}
      <path
        d="M160 0 Q178 120 190 168 M250 0 Q215 120 192 168"
        stroke="url(#rp-gold)"
        strokeWidth="2.4"
        strokeDasharray="3 2"
        fill="none"
      />
      <g transform="translate(191 188)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <circle
            key={a}
            cx="0"
            cy="-12"
            r="6.5"
            transform={`rotate(${a})`}
            fill="url(#rp-pearl)"
            stroke="url(#rp-gold)"
            strokeWidth="1.6"
          />
        ))}
        <circle r="7" fill="url(#rp-gold)" />
      </g>
    </svg>
  );
}

function Butterfly({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 100"
      className={`pointer-events-none absolute ${className}`}
    >
      <g transform="rotate(-12 60 50)">
        <path
          d="M58 48 C40 10 8 8 6 26 C4 42 28 52 58 52Z"
          fill="url(#rp-wing)"
          stroke="#8b1048"
          strokeWidth="1.4"
        />
        <path
          d="M58 54 C36 56 20 76 32 88 C42 96 54 76 58 56Z"
          fill="url(#rp-wing)"
          stroke="#8b1048"
          strokeWidth="1.4"
        />
        <path
          d="M62 48 C80 10 112 8 114 26 C116 42 92 52 62 52Z"
          fill="url(#rp-wing)"
          stroke="#8b1048"
          strokeWidth="1.4"
        />
        <path
          d="M62 54 C84 56 100 76 88 88 C78 96 66 76 62 56Z"
          fill="url(#rp-wing)"
          stroke="#8b1048"
          strokeWidth="1.4"
        />
        <path
          d="M56 46 L24 26 M56 50 L18 38 M64 46 L96 26 M64 50 L102 38"
          stroke="#8b1048"
          strokeWidth="1"
          opacity="0.55"
        />
        <circle cx="22" cy="28" r="3" fill="#fff" opacity="0.8" />
        <circle cx="98" cy="28" r="3" fill="#fff" opacity="0.8" />
        <rect x="57.5" y="34" width="5" height="36" rx="2.5" fill="#5c0b30" />
        <path
          d="M59 35 C55 24 50 20 46 18 M61 35 C65 24 70 20 74 18"
          stroke="#5c0b30"
          strokeWidth="1.4"
          fill="none"
        />
      </g>
    </svg>
  );
}

function HeartTrail({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 130 80"
      className={`pointer-events-none absolute ${className}`}
    >
      <path
        d="M4 60 C30 78 60 70 78 50 C92 34 80 14 70 24 C60 14 48 34 62 50 C76 66 104 60 126 46"
        fill="none"
        stroke="#9c1c5a"
        strokeWidth="2"
        strokeDasharray="3 5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function GiftBox({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 160 170"
      className={`pointer-events-none absolute ${className}`}
    >
      <rect x="20" y="70" width="120" height="96" rx="6" fill="#fdeef4" />
      <rect x="14" y="56" width="132" height="24" rx="5" fill="#fff6fa" />
      <rect x="70" y="56" width="20" height="110" fill="#f06b9b" />
      <rect x="20" y="80" width="120" height="6" fill="#f7c6d8" />
      <path
        d="M80 56 C56 20 24 30 40 50 C48 58 66 58 80 56Z"
        fill="#f06b9b"
        stroke="#c93b74"
        strokeWidth="1.5"
      />
      <path
        d="M80 56 C104 20 136 30 120 50 C112 58 94 58 80 56Z"
        fill="#f06b9b"
        stroke="#c93b74"
        strokeWidth="1.5"
      />
      <path
        d="M78 58 L60 86 M82 58 L100 86"
        stroke="#f06b9b"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="80" cy="56" r="9" fill="#e0487f" />
      <path
        d="M128 120 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4z"
        fill="#fff"
        opacity="0.9"
      />
    </svg>
  );
}

function Crown({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 80"
      className={`pointer-events-none ${className}`}
    >
      <path
        d="M10 66 L4 18 L32 40 L60 6 L88 40 L116 18 L110 66Z"
        fill="url(#rp-gold)"
        stroke="#a06b12"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <rect
        x="8"
        y="62"
        width="104"
        height="12"
        rx="3"
        fill="url(#rp-gold)"
        stroke="#a06b12"
        strokeWidth="2"
      />
      <circle cx="4" cy="16" r="5" fill="url(#rp-pearl)" />
      <circle cx="60" cy="5" r="5" fill="url(#rp-pearl)" />
      <circle cx="116" cy="16" r="5" fill="url(#rp-pearl)" />
      <circle cx="60" cy="44" r="6" fill="#d81b60" stroke="#fff" />
      <circle cx="34" cy="52" r="4" fill="#d81b60" stroke="#fff" />
      <circle cx="86" cy="52" r="4" fill="#d81b60" stroke="#fff" />
      <circle cx="30" cy="68" r="2.5" fill="#fff" />
      <circle cx="60" cy="68" r="2.5" fill="#fff" />
      <circle cx="90" cy="68" r="2.5" fill="#fff" />
    </svg>
  );
}

function BrushStroke({ className }: { className: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 130"
      preserveAspectRatio="none"
      className={`pointer-events-none absolute ${className}`}
    >
      <path
        d="M8 22 C60 10 160 14 240 8 C300 4 360 6 392 14 C398 40 390 70 396 104 C340 118 250 112 170 120 C110 126 50 118 6 112 C12 84 2 50 8 22Z"
        fill="#f9b9d2"
        opacity="0.9"
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

export function HeroBanner() {
  return (
    <section
      aria-labelledby="home-hero-title"
      className="relative isolate overflow-hidden bg-[radial-gradient(ellipse_at_60%_40%,#fde4ef_0%,#f9cfe1_45%,#f4b6d0_100%)]"
    >
      <SharedDefs />

      {/* bokeh */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <span className="absolute left-[30%] top-[8%] size-24 rounded-full bg-white/40 blur-2xl" />
        <span className="absolute left-[46%] top-[60%] size-40 rounded-full bg-white/30 blur-3xl" />
        <span className="absolute right-[18%] top-[30%] size-28 rounded-full bg-white/35 blur-2xl" />
        <span className="absolute left-[6%] top-[45%] size-16 rounded-full bg-white/40 blur-xl" />
        <span className="absolute right-[30%] top-[4%] size-10 rounded-full bg-white/60 blur-md" />
        <span className="absolute left-[38%] bottom-[10%] size-8 rounded-full bg-white/60 blur-sm" />
      </div>

      {/* corner decorations */}
      <RoseClusterTop className="-left-6 -top-6 w-36 sm:w-48 md:w-56" />
      <RoseClusterBottom className="-left-8 bottom-[-4rem] hidden w-40 md:block lg:w-48" />
      <Necklaces className="-right-2 top-0 w-36 sm:w-44 md:w-56 lg:w-64" />
      <Butterfly className="right-[3%] top-[34%] hidden w-24 md:block lg:w-28" />
      <HeartTrail className="right-[2%] top-[48%] hidden w-28 md:block" />
      <GiftBox className="-right-3 bottom-4 w-24 sm:w-28 md:bottom-12 md:w-32 lg:w-36" />

      <div className="relative mx-auto grid max-w-[1400px] md:min-h-[38rem] md:grid-cols-[40%_60%] lg:min-h-[42rem]">
        {/* text */}
        <div className="relative z-10 flex flex-col items-center px-4 pb-6 pt-14 text-center sm:pt-16 md:order-2 md:items-center md:justify-center md:pb-14 md:pl-0 md:pr-[16%] md:pt-10">
          <Heart
            aria-hidden="true"
            className="mb-[-0.5rem] ml-[30%] size-10 stroke-[2.2] text-[#b0124f] sm:size-12 md:size-14"
          />
          <h1
            id="home-hero-title"
            className="flex flex-col items-center leading-none text-[#a8104f]"
          >
            <span
              className="text-[clamp(3.6rem,8.2vw,7.6rem)] leading-[1.05]"
              style={outlinedText(5, "0 10px 16px rgba(120,10,60,0.28)")}
            >
              Welcome
            </span>
            <span className="mt-[-0.3em] flex w-full items-center justify-center gap-3 text-[clamp(2rem,4.2vw,3.8rem)] text-[#6d2410]">
              <span className="h-[3px] w-[18%] rounded-full bg-gradient-to-r from-transparent to-[#b07a3c]" />
              <span style={outlinedText(4, "0 6px 10px rgba(80,20,10,0.25)")}>
                to
              </span>
              <span className="h-[3px] w-[18%] rounded-full bg-gradient-to-l from-transparent to-[#b07a3c]" />
            </span>
            <span className="relative mt-[-0.15em] inline-block text-[clamp(4.2rem,9.6vw,9rem)] leading-[1]">
              <Crown className="absolute -left-[0.62em] -top-[0.12em] w-[0.75em] -rotate-[18deg] drop-shadow-md" />
              <span
                style={outlinedText(5, "0 10px 16px rgba(120,10,60,0.28)")}
              >
                Rachel
              </span>
            </span>
            <span className="relative mt-[-0.1em] self-center pl-[18%] text-[clamp(2.6rem,5.4vw,5rem)] text-[#cf1f6e] sm:self-end sm:pl-0 sm:pr-[2%]">
              <span style={outlinedText(4, "0 8px 12px rgba(120,10,60,0.25)")}>
                Paradise
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 300 24"
                className="absolute -bottom-[0.18em] left-[8%] w-[95%]"
              >
                <path
                  d="M4 16 C80 6 200 4 296 12"
                  stroke="#b0124f"
                  strokeWidth="6"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </span>
          </h1>

          <div className="mt-8 flex w-full flex-col items-center gap-6 sm:mt-10 lg:flex-row lg:items-center lg:justify-center lg:gap-8">
            <p
              className="relative px-8 py-4 text-left text-2xl font-bold leading-snug text-[#5b1033] sm:text-3xl"
              style={{ fontFamily: HAND_FONT }}
            >
              <BrushStroke className="inset-0 -z-10 size-full" />
              Handmade with Love
              <br />
              Just for You{" "}
              <Heart
                aria-hidden="true"
                className="inline size-6 -translate-y-0.5 stroke-[2.4] text-[#b0124f]"
              />
            </p>
            <Link
              to="/shop"
              className="group inline-flex items-center gap-3 rounded-full border-[3px] border-[#f6c65b] bg-[linear-gradient(180deg,#f0418c_0%,#c2185b_55%,#9c0d4b_100%)] px-8 py-3.5 text-3xl font-bold text-white shadow-[0_10px_24px_rgba(156,13,75,0.35),inset_0_2px_0_rgba(255,255,255,0.35)] transition-transform hover:-translate-y-0.5 sm:text-4xl"
              style={{ fontFamily: HAND_FONT }}
            >
              <ShoppingCart
                aria-hidden="true"
                className="size-9 stroke-[2.2] transition-transform group-hover:-rotate-6"
              />
              Shop Now
            </Link>
          </div>
        </div>

        {/* portrait cut-out */}
        <div className="relative flex h-[26rem] items-end justify-center sm:h-[32rem] md:order-1 md:h-auto">
          <img
            src={PORTRAIT_CUTOUT}
            alt="Saranya Rachel, founder of Rachel Paradise"
            className="relative z-[1] h-full max-h-[40rem] w-auto object-contain object-bottom drop-shadow-[0_12px_24px_rgba(120,10,60,0.25)] md:absolute md:bottom-0 md:left-1/2 md:h-[96%] md:-translate-x-[42%]"
            fetchPriority="high"
            loading="eager"
          />
        </div>
      </div>
    </section>
  );
}
