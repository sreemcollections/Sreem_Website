import { useEffect } from 'react';
import { Outlet, useNavigate, Link } from 'react-router-dom';
import { isAdminAuthenticated, adminLogout, ADMIN_ROUTE_BASE } from '@/lib/sanity-admin';
import { Button } from '@/components/ui/button';
import { LogOut, ArrowLeft, Store } from 'lucide-react';

export default function AdminLayout() {
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAdminAuthenticated()) {
      navigate(`${ADMIN_ROUTE_BASE}/login`);
    }
  }, [navigate]);

  if (!isAdminAuthenticated()) return null;

  const handleLogout = () => {
    adminLogout();
    navigate(`${ADMIN_ROUTE_BASE}/login`);
  };

  return (
    <div className="min-h-screen bg-amber-50/30">
      {/* Simple Top Bar — familiar pattern like a website header */}
      <header className="bg-white border-b border-amber-100 sticky top-0 z-30 shadow-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to={ADMIN_ROUTE_BASE} className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center shadow">
              <Store className="w-5 h-5 text-white" />
            </div>
            <h1 className="font-bold text-amber-900 text-lg">Sreem Admin</h1>
          </Link>

          <div className="flex items-center gap-1 sm:gap-2">
            <Link to="/">
              <Button variant="ghost" size="sm" className="text-gray-500 hover:text-amber-800 hover:bg-amber-50 gap-2 h-10">
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back to Website</span>
              </Button>
            </Link>
            <Button
              variant="ghost"
              size="sm"
              className="text-red-400 hover:text-red-600 hover:bg-red-50 gap-2 h-10"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Logout</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Content — centered with comfortable max-width */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
