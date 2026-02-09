import type React from 'react';
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Lock, Eye, EyeOff, ShieldAlert } from 'lucide-react';
import {
  verifyAdminPassword,
  setAdminAuthenticated,
  isLockedOut,
  recordFailedAttempt,
  clearLockout,
  ADMIN_ROUTE_BASE,
} from '@/lib/sanity-admin';

export default function AdminLogin() {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lockoutRemaining, setLockoutRemaining] = useState(0);
  const navigate = useNavigate();

  // Check lockout on mount and tick down
  useEffect(() => {
    const check = () => {
      const { locked, remainingMs } = isLockedOut();
      setLockoutRemaining(locked ? Math.ceil(remainingMs / 1000) : 0);
    };
    check();
    const interval = setInterval(check, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutRemaining > 0) return;
    setLoading(true);
    setError('');

    // Small delay to deter rapid attempts
    await new Promise((r) => setTimeout(r, 600));

    const isValid = await verifyAdminPassword(password);
    if (isValid) {
      clearLockout();
      setAdminAuthenticated();
      navigate(ADMIN_ROUTE_BASE);
    } else {
      const result = recordFailedAttempt();
      if (result.locked) {
        setError('Too many failed attempts. Please wait 15 minutes.');
      } else {
        setError(`Incorrect password. ${result.remainingAttempts} attempt${result.remainingAttempts !== 1 ? 's' : ''} remaining.`);
      }
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 via-white to-orange-50 p-4">
      <Card className="w-full max-w-md shadow-xl border-amber-200/50">
        <CardHeader className="text-center space-y-4 pb-2">
          <div className="mx-auto w-16 h-16 rounded-full bg-gradient-to-br from-amber-600 to-amber-800 flex items-center justify-center shadow-lg">
            <Lock className="w-8 h-8 text-white" />
          </div>
          <div>
            <CardTitle className="text-2xl font-bold tracking-tight text-amber-900">
              Sreem Admin
            </CardTitle>
            <CardDescription className="text-amber-700/70 mt-1">
              Enter your password to access the admin panel
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="relative">
              <Input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                className="pr-10 h-12 text-base border-amber-200 focus-visible:ring-amber-500"
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-amber-500 hover:text-amber-700 transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {lockoutRemaining > 0 && (
              <div className="flex items-center gap-2 text-sm text-red-600 bg-red-50 px-3 py-2 rounded-md">
                <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                <span>Locked out. Try again in {Math.ceil(lockoutRemaining / 60)} min {lockoutRemaining % 60}s</span>
              </div>
            )}

            {error && lockoutRemaining === 0 && (
              <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-md">{error}</p>
            )}

            <Button
              type="submit"
              className="w-full h-12 text-base bg-amber-700 hover:bg-amber-800 text-white"
              disabled={loading || !password || lockoutRemaining > 0}
            >
              {loading ? 'Verifying...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
