import { useState } from "react"
import { Link, NavLink, useNavigate } from "react-router-dom"
import { useAuth } from "../context/AuthContext"
import { Logo } from "./Logo"
import { Button } from "@/components/ui/button"

const NAV_LINKS = [
  { to: "/plan", label: "Plan" },
  { to: "/scan", label: "Scan" },
  { to: "/chat", label: "Chat" },
  { to: "/history", label: "History" },
  { to: "/trips", label: "Trips" },
]

function desktopLinkClass({ isActive }: { isActive: boolean }) {
  return `border-b-2 px-1 py-1 text-sm font-medium transition-colors ${
    isActive
      ? "border-brass text-foreground"
      : "border-transparent text-muted-foreground hover:text-foreground"
  }`
}

function mobileLinkClass({ isActive }: { isActive: boolean }) {
  return `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted"
  }`
}

const ctaClass =
  "inline-flex h-9 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"

export function Header() {
  const { user, isAuthenticated, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)

  function handleLogout() {
    setMenuOpen(false)
    logout()
    navigate("/")
  }

  return (
    <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-8">
        <Link to="/" aria-label="Navora home" onClick={() => setMenuOpen(false)}>
          <Logo />
        </Link>

        {isAuthenticated ? (
          <>
            <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
              {NAV_LINKS.map((link) => (
                <NavLink key={link.to} to={link.to} className={desktopLinkClass}>
                  {link.label}
                </NavLink>
              ))}
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              {user?.name && (
                <span className="max-w-[10rem] truncate text-sm text-muted-foreground">{user.name}</span>
              )}
              <Button variant="outline" size="sm" onClick={handleLogout}>
                Log out
              </Button>
            </div>

            <button
              type="button"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border md:hidden"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                {menuOpen ? (
                  <path d="M6 6l12 12M18 6L6 18" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Log in
            </Link>
            <Link to="/register" className={ctaClass}>
              Get started
            </Link>
          </div>
        )}
      </div>

      {isAuthenticated && menuOpen && (
        <nav className="border-t px-4 pb-4 pt-2 md:hidden" aria-label="Mobile">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={mobileLinkClass}
                onClick={() => setMenuOpen(false)}
              >
                {link.label}
              </NavLink>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between border-t pt-3">
            <span className="truncate text-sm text-muted-foreground">{user?.name}</span>
            <Button variant="outline" size="sm" onClick={handleLogout}>
              Log out
            </Button>
          </div>
        </nav>
      )}
    </header>
  )
}

export default Header