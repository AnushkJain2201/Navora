import { useState, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { Layout } from "../components/Layout"
import { HeroArt } from "../components/HeroArt"
import { LogoMark } from "../components/Logo"
import { Reveal } from "../components/Reveal"

const primaryCta =
  "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
const secondaryCta =
  "inline-flex h-11 items-center justify-center rounded-lg border border-primary/30 px-6 text-sm font-medium text-foreground transition hover:bg-muted"

interface Feature {
  title: string
  text: string
  icon: ReactNode
}

const iconProps = {
  viewBox: "0 0 24 24",
  className: "h-6 w-6",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
}

const FEATURES: Feature[] = [
  {
    title: "Plan",
    text: "Describe a trip in your own words. Navora builds a day-by-day route through the sites that matter, orders the stops to save you walking, and estimates costs against your budget.",
    icon: (
      <svg {...iconProps}>
        <circle cx="12" cy="12" r="9" />
        <path d="M15.5 8.5l-2 5-5 2 2-5 5-2z" />
      </svg>
    ),
  },
  {
    title: "Scan",
    text: "Point your camera at a gate, a hall or a courtyard. Using your location and AI vision, Navora tells you what you are looking at and why it was built.",
    icon: (
      <svg {...iconProps}>
        <path d="M4 8a2 2 0 012-2h2l1.5-2h5L16 6h2a2 2 0 012 2v9a2 2 0 01-2 2H6a2 2 0 01-2-2V8z" />
        <circle cx="12" cy="12.5" r="3.5" />
      </svg>
    ),
  },
  {
    title: "Ask",
    text: "Chat with a guide grounded in a curated database of landmarks. Ask about rulers, dynasties and architecture, then keep following the thread.",
    icon: (
      <svg {...iconProps}>
        <path d="M5 5h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-4 3.5V17H5a2 2 0 01-2-2V7a2 2 0 012-2z" />
        <path d="M8 10h8M8 13h5" />
      </svg>
    ),
  },
]

interface Site {
  name: string
  place: string
  era: string
  image: string
}

// Put matching photos in frontend/public/images/sites/. Until a file exists,
// the card shows a branded placeholder, so the page always looks finished.
const SITES: Site[] = [
  { name: "Taj Mahal", place: "Agra, India", era: "17th century", image: "/images/sites/taj-mahal.jpg" },
  { name: "Amber Fort", place: "Jaipur, India", era: "16th–17th century", image: "/images/sites/amber-fort.jpg" },
  { name: "Qutub Minar", place: "Delhi, India", era: "13th century", image: "/images/sites/qutub-minar.jpg" },
  { name: "Pyramids of Giza", place: "Giza, Egypt", era: "c. 2600 BCE", image: "/images/sites/giza-pyramids.jpg" },
  { name: "Karnak Temple", place: "Luxor, Egypt", era: "from c. 2000 BCE", image: "/images/sites/karnak.jpg" },
  { name: "Abu Simbel", place: "Aswan region, Egypt", era: "13th century BCE", image: "/images/sites/abu-simbel.jpg" },
]

function SiteCard({ site }: { site: Site }) {
  const [failed, setFailed] = useState(false)

  return (
    <figure className="group overflow-hidden rounded-xl border bg-card">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {failed ? (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-primary to-primary/70">
            <LogoMark className="h-14 w-14 opacity-90" />
          </div>
        ) : (
          <img
            src={site.image}
            alt={`${site.name}, ${site.place}`}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        )}
      </div>
      <figcaption className="p-4">
        <p className="font-display text-lg font-semibold leading-tight">{site.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {site.place} · {site.era}
        </p>
      </figcaption>
    </figure>
  )
}

export default function LandingPage() {
  const { isAuthenticated } = useAuth()

  return (
    <Layout>
      {/* Hero */}
      <section className="overflow-hidden bg-background">
        <div className="mx-auto max-w-5xl px-4 pt-12 sm:px-8 sm:pt-20">
          <Reveal immediate>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass">
              Giza 29.98° N ·· Jaipur 26.91° N
            </p>
          </Reveal>

          <Reveal immediate delay={100}>
            <h1 className="mt-4 max-w-3xl font-display text-4xl font-semibold leading-[1.05] sm:text-5xl lg:text-6xl">
              Two ancient worlds.
              <br />
              <span className="text-brass">One route</span> through history.
            </h1>
          </Reveal>

          <Reveal immediate delay={200}>
            <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
              Plan a trip, scan a monument, or ask about the dynasties behind it. Navora guides you through the
              temples, forts and tombs of India and Egypt.
            </p>
          </Reveal>

          <Reveal immediate delay={300}>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={isAuthenticated ? "/plan" : "/register"} className={primaryCta}>
                {isAuthenticated ? "Plan a trip" : "Start planning"}
              </Link>
              <Link to={isAuthenticated ? "/scan" : "/login"} className={secondaryCta}>
                {isAuthenticated ? "Scan a landmark" : "Log in"}
              </Link>
            </div>
          </Reveal>
        </div>

        <Reveal immediate delay={450} className="mt-10 sm:mt-14">
          <HeroArt className="block h-[220px] w-full sm:h-[320px] lg:h-[440px]" />
        </Reveal>
      </section>

      {/* Numbers band, continues the navy ground of the illustration */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-5xl grid-cols-1 gap-6 px-4 py-8 text-center sm:grid-cols-3 sm:px-8">
          {[
            { value: "400+", label: "curated landmarks" },
            { value: "2", label: "civilizations, one atlas" },
            { value: "3", label: "ways to explore: plan, scan, ask" },
          ].map((stat, i) => (
            <Reveal key={stat.label} delay={i * 100}>
              <p className="font-display text-3xl font-semibold">{stat.value}</p>
              <p className="mt-1 text-sm text-primary-foreground/75">{stat.label}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="bg-background">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-8 sm:py-24">
          <Reveal>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass">What you can do</p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-4xl">
              Three ways to travel through time
            </h2>
          </Reveal>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {FEATURES.map((feature, i) => (
              <Reveal key={feature.title} delay={i * 120}>
                <div className="h-full rounded-xl border bg-card p-6 transition-shadow hover:shadow-md">
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    {feature.icon}
                  </div>
                  <h3 className="mt-5 font-display text-xl font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{feature.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Featured sites */}
      <section className="border-t bg-muted/40">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-8 sm:py-24">
          <Reveal>
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-brass">Featured sites</p>
            <h2 className="mt-3 max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-4xl">
              Where the story is written in stone
            </h2>
            <p className="mt-3 max-w-2xl text-muted-foreground">
              From the tombs of the Nile to the forts of Rajasthan, every route starts with a place that outlasted its
              builders.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SITES.map((site, i) => (
              <Reveal key={site.name} delay={(i % 3) * 100}>
                <SiteCard site={site} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Closing call to action */}
      <section className="bg-background">
        <div className="mx-auto max-w-5xl px-4 py-16 sm:px-8 sm:py-24">
          <Reveal>
            <div className="rounded-2xl bg-primary px-6 py-12 text-center text-primary-foreground sm:px-12">
              <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold leading-tight sm:text-4xl">
                Where will your story begin?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-primary-foreground/75">
                Tell Navora a destination, a length of stay and a budget. Your route is ready in under a minute.
              </p>
              <Link
                to={isAuthenticated ? "/plan" : "/register"}
                className="mt-8 inline-flex h-11 items-center justify-center rounded-lg bg-brass px-6 text-sm font-medium text-primary transition hover:opacity-90"
              >
                {isAuthenticated ? "Plan a trip" : "Create your free account"}
              </Link>
            </div>
          </Reveal>
        </div>
      </section>
    </Layout>
  )
}
