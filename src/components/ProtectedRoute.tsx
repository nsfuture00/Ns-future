import React, { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Clock, KeyRound, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../lib/firestoreError';
import type { UserRole } from '../types/portal';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export function getPortalHomePath(role: UserRole): string {
  if (role === 'admin') return '/admin';
  if (role === 'teacher') return '/teacher';
  return '/student';
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ allowedRoles, children }) => {
  const {
    authReady,
    userProfile,
    inactivityWarning,
    dismissInactivityWarning,
    completeFirstLoginPasswordChange,
    logout,
  } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <div className="w-8 h-8 border-2 border-blue-700 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">Verifying portal access...</p>
        </div>
      </div>
    );
  }

  if (!userProfile) {
    return <Navigate to="/login" replace />;
  }

  if (userProfile.blocked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">Account Restricted</h2>
          <p className="text-sm text-slate-600 mb-6">
            Your portal access has been paused by the NS Future Pillar Admin. Please contact support for assistance.
          </p>
          <button
            onClick={() => void logout()}
            className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 cursor-pointer"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(userProfile.role)) {
    return <Navigate to={getPortalHomePath(userProfile.role)} replace />;
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError('');
    if (newPassword.length < 6) {
      setPwError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwSaving(true);
    try {
      await completeFirstLoginPasswordChange(newPassword);
    } catch (err) {
      setPwError(
        formatFriendlyError(err, 'Could not update password. Please sign in again.')
      );
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <>
      {inactivityWarning && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-slate-900 text-white rounded-xl p-4 shadow-xl border border-slate-700 flex items-start gap-3">
          <Clock className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="flex-1 text-sm">
            <p className="font-semibold">Session timeout warning</p>
            <p className="text-slate-300 text-xs mt-1">
              You will be logged out automatically in under 1 minute due to inactivity.
            </p>
            <button
              onClick={dismissInactivityWarning}
              className="mt-2.5 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-semibold hover:bg-amber-400 cursor-pointer"
            >
              Stay Signed In
            </button>
          </div>
        </div>
      )}

      {userProfile.mustChangePassword ? (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
              <KeyRound className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">Set Your New Password</h2>
            <p className="text-sm text-slate-600 mt-1.5 mb-6">
              Welcome, <span className="font-semibold text-slate-900">{userProfile.name}</span> ({userProfile.loginId}).
              For security, please set a personal password before entering your portal.
            </p>
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">New Password</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Confirm Password</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                  required
                />
              </div>
              {pwError && <p className="text-xs font-medium text-rose-600">{pwError}</p>}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-60 cursor-pointer"
                >
                  {pwSaving ? 'Updating...' : 'Save Password & Continue'}
                </button>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="py-2.5 px-4 rounded-lg border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
                >
                  Logout
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : (
        children
      )}
    </>
  );
};
