import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Shield, Ticket, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button, getButtonClasses } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

export function MainLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/', label: 'Overview', end: true },
    { to: '/events', label: 'Events' },
    ...(isAuthenticated ? [{ to: '/dashboard', label: 'Dashboard' }] : []),
    ...(isAuthenticated && user?.role === 'MEMBER'
      ? [{ to: '/bookings', label: 'My Bookings' }]
      : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin Console' }] : []),
  ];

  const handleLogout = async () => {
    await logout();
    setMobileMenuOpen(false);
    navigate('/login', { replace: true });
  };

  const linkClass = ({ isActive }) =>
    `px-2.5 lg:px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-brand-50 text-brand-700'
        : 'text-ink-muted hover:text-ink hover:bg-slate-100'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 font-semibold text-ink tracking-tight shrink-0 whitespace-nowrap"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-700 text-white shadow-sm">
              <Ticket className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-base sm:text-lg">Evently</span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-3 shrink-0">
            {isAuthenticated ? (
              <>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-ink whitespace-nowrap max-w-[100px] lg:max-w-none truncate">
                    {user?.name}
                  </span>
                  <Badge tone={isAdmin ? 'success' : 'brand'} className="whitespace-nowrap">
                    {isAdmin ? (
                      <Shield className="h-3 w-3" aria-hidden="true" />
                    ) : null}
                    {user?.role}
                  </Badge>
                </div>
                <Button variant="ghost" size="sm" onClick={handleLogout}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className={getButtonClasses({ variant: 'ghost', size: 'sm' })}
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className={getButtonClasses({ variant: 'primary', size: 'sm' })}
                >
                  Create account
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-slate-100"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {mobileMenuOpen ? (
          <div className="lg:hidden border-t border-slate-200 bg-surface px-4 py-3 space-y-2">
            <nav aria-label="Mobile navigation" className="space-y-1">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium ${
                      isActive
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-ink-muted hover:text-ink hover:bg-slate-100'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="pt-2 border-t border-slate-200 flex flex-col gap-2">
              {isAuthenticated ? (
                <>
                  <div className="px-3 py-1 flex items-center justify-between">
                    <span className="text-sm font-medium text-ink">
                      {user?.name}
                    </span>
                    <Badge tone={isAdmin ? 'success' : 'brand'}>
                      {user?.role}
                    </Badge>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleLogout}
                    className="w-full"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </Button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className={getButtonClasses({
                      variant: 'secondary',
                      size: 'sm',
                      className: 'w-full',
                    })}
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className={getButtonClasses({
                      variant: 'primary',
                      size: 'sm',
                      className: 'w-full',
                    })}
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : null}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-ink-subtle">
          <p>Evently — Incubyte Event Ticket Booking System</p>
          <p>Built with React, Express, Prisma &amp; MySQL</p>
        </div>
      </footer>
    </div>
  );
}
