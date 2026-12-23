import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Radio,
  Target,
  Trophy,
  Shield,
  User,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';

function ConnectionPill({ status }) {
  const styles = {
    Live: {
      wrap: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
      icon: Wifi,
      dot: 'bg-emerald-400 live-dot',
    },
    Reconnecting: {
      wrap: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
      icon: RefreshCw,
      dot: 'bg-amber-400',
    },
    Offline: {
      wrap: 'bg-red-500/15 border-red-500/40 text-red-300',
      icon: WifiOff,
      dot: 'bg-red-400',
    },
  };
  const cfg = styles[status] || styles.Offline;
  const Icon = cfg.icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${cfg.wrap}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      <Icon className={`w-3 h-3 ${status === 'Reconnecting' ? 'animate-spin' : ''}`} />
      <span>{status}</span>
    </span>
  );
}

export default function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const { connectionStatus } = useMatch();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'Match Centre', icon: Radio, end: true },
    { to: '/predictions', label: 'Predictions', icon: Target },
    { to: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', icon: Shield }] : []),
  ];

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-navy-700/80 bg-navy-950/90 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link to="/" className="shrink-0" onClick={() => setMobileOpen(false)}>
            <BrandLogo size={32} />
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                      : 'text-slate-300 hover:bg-navy-800 hover:text-white border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="hidden md:flex items-center gap-3">
            <ConnectionPill status={connectionStatus} />

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/profile"
                  className="inline-flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-900 px-3 py-1.5 text-sm text-slate-200 hover:border-navy-600 hover:text-white transition-colors"
                >
                  <User className="w-4 h-4 text-blue-400" />
                  <span className="max-w-[120px] truncate">{user.name}</span>
                  {isAdmin && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                      Admin
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log out"
                  className="inline-flex items-center justify-center rounded-lg border border-navy-700 bg-navy-900 p-2 text-slate-400 hover:text-red-300 hover:border-red-500/40 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-1.5 text-sm font-medium text-slate-200 hover:text-white hover:bg-navy-800 transition-colors"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2">
            <ConnectionPill status={connectionStatus} />
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle menu"
              className="rounded-lg border border-navy-700 bg-navy-900 p-2 text-slate-200"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-navy-700/80 bg-navy-900 px-4 py-3 space-y-2">
          {navItems.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                  isActive
                    ? 'bg-blue-500/15 text-blue-300'
                    : 'text-slate-300 hover:bg-navy-800'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
          <div className="pt-2 border-t border-navy-700/80 flex flex-col gap-2">
            {isAuthenticated ? (
              <>
                <Link
                  to="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-navy-800"
                >
                  <User className="w-4 h-4 text-blue-400" />
                  {user.name} ({user.role})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-red-300 hover:bg-navy-800 text-left"
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </>
            ) : (
              <div className="flex gap-2">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg border border-navy-700 py-2 text-center text-sm font-medium text-slate-200"
                >
                  Log in
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg bg-blue-600 py-2 text-center text-sm font-semibold text-white"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
