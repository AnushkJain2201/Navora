interface LogoMarkProps {
  className?: string
}

/**
 * The Navora mark: a pointed Mughal-style arch (India), a pyramid (Egypt)
 * and a sun disc between them, standing on one ground line.
 */
export function LogoMark({ className = "h-8 w-8" }: LogoMarkProps) {
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label="Navora logo">
      <rect width="48" height="48" rx="11" className="fill-primary" />
      <circle cx="24" cy="17.5" r="1.9" className="fill-brass" />
      <path d="M17 38 L24 23 L31 38 Z" className="fill-brass" />
      <path
        d="M13 38 V26 C13 20 19 17 24 9 C29 17 35 20 35 26 V38"
        fill="none"
        className="stroke-background"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M9 38.5 H39" className="stroke-background" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  )
}

interface LogoProps {
  className?: string
  markClassName?: string
}

export function Logo({ className = "", markClassName = "h-8 w-8" }: LogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark className={markClassName} />
      <span className="font-display text-xl font-semibold leading-none tracking-tight text-foreground">
        Navora
      </span>
    </span>
  )
}
