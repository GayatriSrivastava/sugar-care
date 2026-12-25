import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Droplets,
  Utensils,
  Pill,
  Users,
  CalendarDays,
  Bell,
  FileBarChart2,
  Settings,
  UserCircle,
  WifiOff,
  RefreshCw,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const Layout: React.FC = () => {
  const { profile, isOnline, pendingSyncCount, syncNow, signOut } = useAuth();
  const navigate = useNavigate();

  const primaryNav = [
    { to: '/', label: 'Home', icon: Home },
    { to: '/sugar', label: 'Sugar', icon: Droplets },
    { to: '/meals', label: 'Meals', icon: Utensils },
    { to: '/medicines', label: 'Medicines', icon: Pill },
    { to: '/family', label: 'Family', icon: Users },
  ];

  const secondaryNav = [
    { to: '/timetable', label: 'Meal Timetable', icon: CalendarDays },
    { to: '/reminders', label: 'Reminders', icon: Bell },
    { to: '/reports', label: 'Reports', icon: FileBarChart2 },
    { to: '/settings', label: 'Settings', icon: Settings },
    { to: '/profile', label: 'Profile', icon: UserCircle },
  ];

  const handleSignOut = async () => {
    await signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-surface text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 bg-white border-r border-border min-h-screen sticky top-0">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-lg">
              SC
            </div>
            <div>
              <h1 className="font-bold text-lg text-primary leading-tight">SugarCare</h1>
              <p className="text-xs text-muted">Every Day Counts</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            Daily Care
          </p>
          {primaryNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-3 rounded-xl text-base font-medium transition-colors ${
                  isActive
                    ? 'bg-mint text-primary font-semibold'
                    : 'text-ink hover:bg-surface'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          ))}

          <p className="px-3 pt-4 text-xs font-semibold uppercase tracking-wider text-muted mb-2">
            More
          </p>
          {secondaryNav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-3 rounded-xl text-base font-medium transition-colors ${
                  isActive
                    ? 'bg-mint text-primary font-semibold'
                    : 'text-ink hover:bg-surface'
                }`
              }
            >
              <item.icon className="w-5 h-5" />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-border">
          <div className="text-sm font-medium text-ink truncate">
            {profile?.full_name || 'User'}
          </div>
          <div className="text-xs text-muted capitalize mb-3">
            {profile?.role === 'patient' ? 'Patient Account' : 'Family Member'}
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-medium text-alert hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 md:pb-8">
        {/* Top Status Bar */}
        <header className="bg-white border-b border-border px-4 py-3 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-2 md:hidden">
            <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-bold text-sm">
              SC
            </div>
            <span className="font-bold text-primary text-lg">SugarCare</span>
          </div>
          <div className="hidden md:block text-sm text-muted">
            Small daily habits. Better health together.
          </div>

          <div className="flex items-center gap-2">
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber/15 text-amber text-xs font-semibold">
                <WifiOff className="w-3.5 h-3.5" />
                Offline
              </span>
            )}
            {pendingSyncCount > 0 && (
              <button
                onClick={syncNow}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-mint text-primary text-xs font-semibold"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sync ({pendingSyncCount})
              </button>
            )}
            <NavLink
              to="/reminders"
              className="p-2 rounded-xl hover:bg-surface text-ink"
              aria-label="Reminders"
            >
              <Bell className="w-5 h-5" />
            </NavLink>
            <NavLink
              to="/settings"
              className="p-2 rounded-xl hover:bg-surface text-ink md:hidden"
              aria-label="Settings"
            >
              <Settings className="w-5 h-5" />
            </NavLink>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 max-w-5xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-border z-40 px-2 py-1.5 flex justify-around items-center">
        {primaryNav.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1.5 px-3 rounded-xl min-w-[60px] text-xs font-medium transition-colors ${
                isActive ? 'text-primary bg-mint/70 font-semibold' : 'text-muted'
              }`
            }
          >
            <item.icon className="w-6 h-6 mb-0.5" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
};
