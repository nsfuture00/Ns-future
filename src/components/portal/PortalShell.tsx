import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { INSTITUTE_CONFIG } from '../../config/instituteConfig';
import { useAuth } from '../../context/AuthContext';

export interface NavTabItem {
  id: string;
  label: string;
  icon: React.ReactNode;
}

interface PortalShellProps {
  portalTitle: string;
  roleLabel: string;
  navItems: NavTabItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  children: React.ReactNode;
}

export const PortalShell: React.FC<PortalShellProps> = ({
  portalTitle,
  roleLabel,
  navItems,
  activeTab,
  onSelectTab,
  children,
}) => {
  const { userProfile, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeNav = navItems.find((n) => n.id === activeTab);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0F172A] flex">
      {/* Desktop Dark Oxford Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-[#0D1B2A] text-white border-r border-[#1E293B] shrink-0">
        <div className="h-16 px-5 flex items-center border-b border-white/10">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 whitespace-nowrap"
          >
            <img
              src={INSTITUTE_CONFIG.logoUrl}
              alt={`${INSTITUTE_CONFIG.name} logo`}
              className="w-9 h-9 rounded-full object-cover border border-white/20 bg-white shrink-0"
            />
            <span className="font-display text-base font-extrabold tracking-tight text-white">
              {INSTITUTE_CONFIG.name}
            </span>
          </Link>
        </div>

        <div className="px-4 py-4 border-b border-white/10">
          <p className="text-[11px] font-semibold text-[#FBBF24] tracking-wide">{roleLabel}</p>
          <p className="font-display text-sm font-bold text-white truncate mt-0.5">
            {userProfile?.name}
          </p>
          <p className="font-mono text-xs text-[#94A3B8] truncate mt-0.5">
            {userProfile?.loginId}
          </p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EA580C] text-white font-semibold'
                    : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-1">
          <Link
            to="/"
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#CBD5E1] hover:bg-white/10 hover:text-white transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Public Website
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0D1B2A]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#0D1B2A] text-white h-full flex flex-col z-10 border-r border-[#1E293B]">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <div className="inline-flex items-center gap-2.5">
                <img
                  src={INSTITUTE_CONFIG.logoUrl}
                  alt={`${INSTITUTE_CONFIG.name} logo`}
                  className="w-9 h-9 rounded-full object-cover border border-white/20 bg-white shrink-0"
                />
                <span className="font-display font-extrabold text-white">
                  {INSTITUTE_CONFIG.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="p-2 rounded-lg text-[#CBD5E1] hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-5 py-4 border-b border-white/10">
              <p className="text-[11px] font-semibold text-[#FBBF24]">{roleLabel}</p>
              <p className="font-display text-sm font-bold text-white truncate">
                {userProfile?.name}
              </p>
              <p className="font-mono text-xs text-[#94A3B8] truncate">{userProfile?.loginId}</p>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = item.id === activeTab;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EA580C] text-white font-semibold'
                        : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-white/10 space-y-1">
              <Link
                to="/"
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#CBD5E1] hover:bg-white/10"
              >
                <ExternalLink className="w-4 h-4" />
                Public Website
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/15 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white/95 backdrop-blur-md border-b border-[#E5E1D8] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 rounded-lg text-[#0D1B2A] hover:bg-[#EFECE6] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#64748B] flex items-center gap-2 truncate">
              <span className="font-display font-bold text-[#0F172A]">{portalTitle}</span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-[#475569]">{activeNav?.label}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void logout()}
            className="px-3.5 py-2 rounded-lg border border-[#D8D2C5] bg-white text-xs font-semibold text-[#334155] hover:bg-[#FAF8F5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign Out
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
