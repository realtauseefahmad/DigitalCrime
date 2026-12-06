import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Shield,
  LayoutDashboard,
  FolderKanban,
  FileSearch,
  HardDrive,
  ScrollText,
  Clock,
  AlertTriangle,
  FileText,
  Users,
  History,
  Settings,
  ChevronLeft,
  ChevronRight,
  Bell,
  Search,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/services/api';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/cases', label: 'Cases', icon: FolderKanban },
  { to: '/evidence', label: 'Evidence', icon: HardDrive },
  { to: '/analysis', label: 'Evidence Analysis', icon: FileSearch },
  { to: '/logs', label: 'Log Analysis', icon: ScrollText },
  { to: '/timeline', label: 'Timeline', icon: Clock },
  { to: '/alerts', label: 'Suspicious Alerts', icon: AlertTriangle },
  { to: '/reports', label: 'Reports', icon: FileText },
];

const ADMIN_ITEMS = [
  { to: '/users', label: 'User Management', icon: Users, permission: 'user:manage' },
  { to: '/audit-logs', label: 'Audit Logs', icon: History, permission: 'audit:read' },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const AppLayout: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const { data: statsData } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async () => (await api.get('/dashboard/stats')).data,
    refetchInterval: 30000,
  });

  const unreviewedCount = statsData?.stats?.unreviewed_alerts ?? 0;

  const segments = location.pathname.split('/').filter(Boolean);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/cases?search=${encodeURIComponent(searchTerm.trim())}`);
    }
  };

  const renderNavLink = (item: { to: string; label: string; icon: React.ElementType }) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.to}
        to={item.to}
        onClick={() => setMobileOpen(false)}
        className={({ isActive }) =>
          `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
            isActive
              ? 'bg-[#8B5CF6]/15 text-[#F8FAFC] border border-[#8B5CF6]/40 shadow-glow'
              : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-[#151D32] border border-transparent'
          }`
        }
      >
        <Icon className="w-4 h-4 shrink-0 text-[#8B5CF6]" />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen flex bg-[#080B16] text-[#F8FAFC]">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 flex flex-col bg-[#101629] border-r border-[#1E2942] transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        } ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#1E2942]">
          <Link to="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#8B5CF6] to-[#06B6D4] flex items-center justify-center shrink-0 shadow-glow">
              <Shield className="w-5 h-5 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold tracking-wide text-[#F8FAFC]">DCA PLATFORM</p>
                <p className="text-[10px] tracking-widest text-[#06B6D4] font-semibold">
                  TRACE · TRIAGE · REPORT
                </p>
              </div>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:flex p-1.5 rounded-md text-[#94A3B8] hover:text-white hover:bg-[#151D32]"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-[#94A3B8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {!collapsed && (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
              Investigation
            </p>
          )}
          {NAV_ITEMS.map(renderNavLink)}

          <div className="pt-4 mt-4 border-t border-[#1E2942] space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                Administration
              </p>
            )}
            {ADMIN_ITEMS.filter((i) => !i.permission || hasPermission(i.permission)).map(
              renderNavLink
            )}
          </div>
        </nav>

        {/* User profile footer */}
        <div className="p-3 border-t border-[#1E2942]">
          <div className="flex items-center gap-3 p-2 rounded-lg bg-[#151D32]/70">
            <div className="w-8 h-8 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 flex items-center justify-center text-xs font-bold text-[#A78BFA] shrink-0">
              {user?.full_name?.slice(0, 2).toUpperCase() || 'IN'}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-[#F8FAFC] truncate">{user?.full_name}</p>
                <p className="text-[11px] text-[#06B6D4] truncate">{user?.role}</p>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-1.5 rounded-md text-[#94A3B8] hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar */}
        <header className="h-16 px-4 lg:px-8 bg-[#101629]/80 backdrop-blur border-b border-[#1E2942] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-[#94A3B8] hover:bg-[#151D32]"
            >
              <Menu className="w-5 h-5" />
            </button>
            {/* Breadcrumbs */}
            <nav className="hidden sm:flex items-center gap-2 text-xs text-[#94A3B8]">
              <Link to="/dashboard" className="hover:text-[#F8FAFC]">
                DCA
              </Link>
              {segments.map((seg, idx) => (
                <React.Fragment key={idx}>
                  <span className="text-[#64748B]">/</span>
                  <span className="capitalize text-[#F8FAFC] font-medium">
                    {seg.replace(/-/g, ' ')}
                  </span>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <form onSubmit={handleSearch} className="relative hidden md:block w-64">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search cases, IDs..."
                className="w-full bg-[#080B16] border border-[#1E2942] rounded-lg pl-9 pr-3 py-1.5 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
            </form>

            <Link
              to="/alerts"
              className="relative p-2 rounded-lg bg-[#151D32] border border-[#1E2942] text-[#94A3B8] hover:text-[#F8FAFC] hover:border-[#8B5CF6]/50 transition-colors"
              title="Suspicious Alerts"
            >
              <Bell className="w-4 h-4" />
              {unreviewedCount > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 min-w-[18px] h-[18px] rounded-full bg-[#EF4444] text-[10px] font-bold text-white flex items-center justify-center">
                  {unreviewedCount > 99 ? '99+' : unreviewedCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1600px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
