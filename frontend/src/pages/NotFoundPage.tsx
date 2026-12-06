import { useEffect } from "react"
import { Link, useLocation } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { Layout } from "../components/Layout"
import { Reveal } from "../components/Reveal"

const primaryCta =
  "inline-flex h-11 items-center justify-center rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
const secondaryCta =
  "inline-flex h-11 items-center justify-center rounded-lg border border-primary/30 px-6 text-sm font-medium text-foreground transition hover:bg-muted"

export default function NotFoundPage() {
  const { pathname } = useLocation()
  const { isAuthenticated } = useAuth()

  useEffect(() => {
    const previousTitle = document.title
    document.title = "Page not found · Navora"
    return () => {
      document.title = previousTitle
    }
  }, [])

  return (
    <Layout>
      <section className="bg-background">
        <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-14 text-center sm:px-8 sm:py-24">
          <Reveal immediate>
            <svg viewBox="0 0 240 200" className="h-44 w-auto sm:h-56" aria-hidden="true" focusable="false">
              <path d="M16 172 H224" className="stroke-primary" strokeWidth="3" strokeLinecap="round" />
              <path
                d="M86 172 V100 C86 78 108 68 120 46 C132 68 154 78 154 100 V172 Z"
                className="fill-brass"
                fillOpacity="0.18"
              />
              <path
                d="M70 172 V94 C70 62 100 50 120 20 C140 50 170 62 170 94 V172"
                fill="none"
                className="stroke-primary"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <text
                x="120"
                y="150"
                textAnchor="middle"
                className="fill-brass font-display"
                style={{ fontSize: 76, fontWeight: 600 }}
              >
                ?
              </text>
              <circle cx="38" cy="60" r="2" className="fill-brass" fillOpacity="0.7" />
              <circle cx="206" cy="48" r="2.5" className="fill-brass" fillOpacity="0.7" />
              <circle cx="194" cy="118" r="1.8" className="fill-primary" fillOpacity="0.35" />
              <circle cx="46" cy="116" r="1.8" className="fill-primary" fillOpacity="0.35" />
            </svg>
          </Reveal>

          <Reveal immediate delay={100}>
            <p className="mt-6 font-mono text-xs uppercase tracking-[0.2em] text-brass">Error 404</p>
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-5xl">
              This path doesn&apos;t lead anywhere.
            </h1>
          </Reveal>

          <Reveal immediate delay={200}>
            <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
              The page you were looking for may have moved, or it never existed. Even the best maps have a few
              lost cities.
            </p>
            <p className="mx-auto mt-4 max-w-full break-all rounded-md bg-muted px-3 py-1.5 font-mono text-xs text-muted-foreground">
              {pathname}
            </p>
          </Reveal>

          <Reveal immediate delay={300}>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/" className={primaryCta}>
                Back to the home page
              </Link>
              <Link to={isAuthenticated ? "/plan" : "/login"} className={secondaryCta}>
                {isAuthenticated ? "Plan a trip" : "Log in"}
              </Link>
              {isAuthenticated && (
                <Link to="/chat" className={secondaryCta}>
                  Ask the guide
                </Link>
              )}
            </div>
          </Reveal>
        </div>
      </section>
    </Layout>
  )
}