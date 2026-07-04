import { Link, Outlet, useLocation } from 'react-router-dom';
import { Briefcase, ClipboardList, LayoutDashboard, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ChatWidget } from '@/components/ChatWidget';

export function Layout() {
  const location = useLocation();
  const { user, logout } = useAuth();

  const navItems = user?.role === 'recruiter'
    ? [
        { to: '/recruiter', label: 'Recruiter Dashboard', icon: LayoutDashboard },
      ]
    : [
        { to: '/', label: 'Job Board', icon: Briefcase },
        ...(user?.role === 'candidate'
          ? [{ to: '/my-applications', label: 'My Applications', icon: ClipboardList }]
          : []),
      ];

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link to="/" className="flex items-center gap-2 font-semibold text-lg">
            <Briefcase className="h-6 w-6 text-primary" />
            ResuMatch AI
          </Link>

          <div className="flex items-center gap-4">
            <nav className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.to === '/'
                    ? location.pathname === '/' || location.pathname.startsWith('/jobs')
                    : item.to === '/my-applications'
                      ? location.pathname.startsWith('/my-applications')
                      : location.pathname.startsWith(item.to);

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 border-l border-border pl-4">
              {user ? (
                <>
                  <span className="hidden text-sm text-muted-foreground sm:inline">
                    {user.firstName} ({user.role})
                  </span>
                  <Button variant="outline" size="sm" onClick={logout}>
                    <LogOut className="h-4 w-4" />
                    Logout
                  </Button>
                </>
              ) : (
                <>
                  <Button variant="ghost" size="sm" asChild>
                    <Link to="/login">Sign In</Link>
                  </Button>
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/register">Sign Up</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
      <ChatWidget />
    </div>
  );
}
