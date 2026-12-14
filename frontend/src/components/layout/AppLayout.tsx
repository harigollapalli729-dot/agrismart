import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Sprout, LayoutDashboard, Map, Wheat, Compass, CloudSun, Droplets,
  HeartPulse, TrendingUp, Wallet, Landmark, Bell, FileSpreadsheet,
  User, Users, Settings, Megaphone, ShieldCheck, Activity,
  Menu, ChevronLeft, ChevronRight, Sun, Moon, Languages, LogOut
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useLang } from '../../context/LangContext';
import { apiRequest } from '../../lib/api';

export function AppLayout() {
  const { user, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const { t, toggleLang } = useLang();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    apiRequest<{ unread_count: number }>('/notifications')
      .then((res) => setUnreadCount(res.unread_count || 0))
      .catch(() => {});
  }, []);

  const isAdmin = user?.role === 'admin';

  const farmerLinks = [
    { to: '/farmer/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/farmer/lands', label: t.nav.lands, icon: Map },
    { to: '/farmer/crops', label: t.nav.cropCycles, icon: Wheat },
    { to: '/farmer/recommendations', label: t.nav.recommendations, icon: Compass },
    { to: '/farmer/weather', label: t.nav.weather, icon: CloudSun },
    { to: '/farmer/irrigation', label: t.nav.irrigation, icon: Droplets },
    { to: '/farmer/crop-health', label: t.nav.cropHealth, icon: HeartPulse },
    { to: '/farmer/market-prices', label: t.nav.marketPrices, icon: TrendingUp },
    { to: '/farmer/finance', label: t.nav.finance, icon: Wallet },
    { to: '/farmer/schemes', label: t.nav.schemes, icon: Landmark },
    { to: '/farmer/notifications', label: t.nav.notifications, icon: Bell, badge: unreadCount },
    { to: '/farmer/reports', label: t.nav.reports, icon: FileSpreadsheet },
    { to: '/farmer/profile', label: t.nav.profile, icon: User },
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: t.nav.adminDashboard, icon: LayoutDashboard },
    { to: '/admin/farmers', label: t.nav.adminFarmers, icon: Users },
    { to: '/admin/crops', label: t.nav.adminCrops, icon: Wheat },
    { to: '/admin/market-prices', label: t.nav.adminMarket, icon: TrendingUp },
    { to: '/admin/schemes', label: t.nav.adminSchemes, icon: Landmark },
    { to: '/admin/announcements', label: t.nav.adminAnnouncements, icon: Megaphone },
    { to: '/admin/audit-logs', label: t.nav.adminAudit, icon: Activity },
    { to: '/admin/settings', label: t.nav.adminSettings, icon: Settings },
    { to: '/admin/reports', label: t.nav.reports, icon: FileSpreadsheet },
  ];

  const links: Array<{ to: string; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }> = isAdmin ? adminLinks : farmerLinks;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-stone-200 bg-white transition-all duration-200 dark:border-stone-800 dark:bg-stone-900 lg:static ${
          collapsed ? 'lg:w-20' : 'lg:w-64'
        } ${mobileOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-stone-200 px-4 dark:border-stone-800">
          <Link to="/" className="flex items-center gap-2.5 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-700 text-white shadow-sm">
              <Sprout className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="truncate">
                <p className="text-base font-extrabold tracking-tight text-emerald-800 dark:text-emerald-400">
                  AgriSmart
                </p>
                <p className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
                  {isAdmin ? 'Admin Portal' : 'Farmer Portal'}
                </p>
              </div>
            )}
          </Link>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 lg:block"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {links.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-emerald-700 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-emerald-50 hover:text-emerald-800 dark:text-stone-300 dark:hover:bg-stone-800'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                {!collapsed && 'badge' in item && Number(item.badge) > 0 && (
                  <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 p-3 dark:border-stone-800">
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>{t.nav.logout}</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stone-200 bg-white/90 px-4 backdrop-blur-md dark:border-stone-800 dark:bg-stone-900/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-xs font-medium text-stone-500 sm:flex">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Neon PostgreSQL Connected • JWT Secured</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={toggleLang}
              className="flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              title="Switch English / Telugu"
            >
              <Languages className="h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>{t.common.language}</span>
            </button>

            <button
              onClick={toggleTheme}
              className="rounded-xl border border-stone-200 p-2 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to={isAdmin ? '/admin/announcements' : '/farmer/notifications'}
              className="relative rounded-xl border border-stone-200 p-2 text-stone-700 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>

            <div className="hidden items-center gap-2.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 dark:border-stone-700 dark:bg-stone-800 sm:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                {user?.full_name?.charAt(0).toUpperCase() || 'A'}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold">{user?.full_name}</p>
                <p className="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  {user?.role}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
