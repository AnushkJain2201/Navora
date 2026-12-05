interface HeroArtProps {
  className?: string
}

/**
 * Illustrated skyline: the pyramids and an obelisk of Egypt on the left, a
 * Mughal-style mausoleum with minarets on the right, one sun disc between them.
 * Colours come from the theme (navy = primary, parchment = background, brass).
 */
export function HeroArt({ className = "" }: HeroArtProps) {
  return (
    <svg
      viewBox="0 0 1200 520"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {/* sun disc */}
      <g className="animate-float-slow motion-reduce:animate-none">
        <circle cx="600" cy="280" r="196" fill="none" className="stroke-brass" strokeOpacity="0.35" strokeWidth="1.5" />
        <circle cx="600" cy="280" r="170" className="fill-brass" fillOpacity="0.14" />
        <circle cx="600" cy="280" r="118" className="fill-brass" fillOpacity="0.22" />
      </g>

      {/* far hills */}
      <path
        d="M0 410 C120 372 230 392 340 404 C470 418 560 380 690 390 C820 400 940 362 1060 382 C1120 392 1160 402 1200 398 V520 H0 Z"
        className="fill-primary"
        fillOpacity="0.09"
      />

      {/* pyramids */}
      <g className="fill-primary">
        <polygon points="345,452 455,300 487,452" fillOpacity="0.78" />
        <polygon points="455,300 487,452 565,452" fillOpacity="0.5" />
        <polygon points="500,452 556,372 580,452" fillOpacity="0.78" />
        <polygon points="556,372 580,452 612,452" fillOpacity="0.5" />
        <polygon points="40,452 215,205 262,452" fillOpacity="0.92" />
        <polygon points="215,205 262,452 390,452" fillOpacity="0.6" />
        {/* obelisk */}
        <polygon points="632,452 637,262 641,246 645,262 650,452" fillOpacity="0.92" />
      </g>

      {/* Mughal-style monument */}
      <g className="fill-primary" fillOpacity="0.92">
        <rect x="700" y="430" width="460" height="22" fillOpacity="0.85" />
        <rect x="760" y="422" width="340" height="8" fillOpacity="0.8" />
        <rect x="850" y="300" width="160" height="122" />
        <path d="M880 300 C880 258 906 236 930 186 C954 236 980 258 980 300 Z" />
        <rect x="928" y="158" width="4" height="28" />
        <path d="M852 300 V280 C852 266 862 260 862 252 C862 260 872 266 872 280 V300 Z" />
        <path d="M988 300 V280 C988 266 998 260 998 252 C998 260 1008 266 1008 280 V300 Z" />
        {/* minarets */}
        <rect x="745" y="246" width="18" height="190" />
        <path d="M743 246 C743 230 754 224 754 210 C754 224 765 230 765 246 Z" />
        <rect x="753" y="196" width="2" height="14" />
        <rect x="740" y="300" width="28" height="5" />
        <rect x="740" y="352" width="28" height="5" />
        <rect x="1097" y="246" width="18" height="190" />
        <path d="M1095 246 C1095 230 1106 224 1106 210 C1106 224 1117 230 1117 246 Z" />
        <rect x="1105" y="196" width="2" height="14" />
        <rect x="1092" y="300" width="28" height="5" />
        <rect x="1092" y="352" width="28" height="5" />
        {/* cypress trees */}
        <path d="M805 440 C793 404 795 368 805 344 C815 368 817 404 805 440 Z" fillOpacity="0.7" />
        <path d="M1055 440 C1043 404 1045 368 1055 344 C1065 368 1067 404 1055 440 Z" fillOpacity="0.7" />
      </g>
      <circle cx="930" cy="156" r="4" className="fill-brass" />

      {/* doorways cut out of the monument */}
      <g className="fill-background">
        <path d="M905 422 V352 C905 338 922 332 930 318 C938 332 955 338 955 352 V422 Z" />
        <path d="M862 422 V362 Q872 344 882 362 V422 Z" />
        <path d="M978 422 V362 Q988 344 998 362 V422 Z" />
      </g>

      {/* birds */}
      <g
        fill="none"
        className="stroke-primary animate-drift motion-reduce:animate-none"
        strokeOpacity="0.5"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="M520 130 q10 -9 20 0 q10 -9 20 0" />
        <path d="M660 96 q8 -7 16 0 q8 -7 16 0" />
        <path d="M585 168 q7 -6 14 0 q7 -6 14 0" />
      </g>

      {/* ground */}
      <path
        d="M0 446 C150 428 300 452 450 444 C600 436 750 456 900 446 C1050 436 1120 448 1200 444 V520 H0 Z"
        className="fill-primary"
      />
    </svg>
  )
}
