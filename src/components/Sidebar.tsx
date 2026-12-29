import React, { useState } from 'react';
import {
  Tv,
  Film,
  Clapperboard,
  Smartphone,
  PlusCircle,
  HelpCircle,
  RefreshCw,
  Activity,
  ShieldCheck,
  Shield,
  Home,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  X,
  Wand2,
  Settings,
  Gauge,
} from 'lucide-react';
import { Country } from '../types/iptv';

export type AppView = 'home' | 'player' | 'movies' | 'series';

interface SidebarProps {
  activeView: AppView;
  onChangeView: (view: AppView) => void;
  currentCountry: Country;
  activeSourcesCount: number;
  totalChannels: number;
  moviesCount: number;
  seriesCount: number;
  onOpenCustomPlaylist: () => void;
  onOpenAndroidSource: () => void;
  onOpenRevalidate: () => void;
  onOpenVpn: () => void;
  onOpenWizard: () => void;
  onOpenSettings: () => void;
  onOpenDiagnostics: () => void;
  vpnDetected?: boolean;
  activeVpnCountryLabel?: string;
  isValidating?: boolean;
  onlinePercent?: number | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onChangeView,
  currentCountry,
  activeSourcesCount,
  totalChannels,
  moviesCount,
  seriesCount,
  onOpenCustomPlaylist,
  onOpenAndroidSource,
  onOpenRevalidate,
  onOpenVpn,
  onOpenWizard,
  onOpenSettings,
  onOpenDiagnostics,
  vpnDetected,
  activeVpnCountryLabel,
  isValidating,
  onlinePercent,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const handleAction = (fn: () => void) => {
    setMobileOpen(false);
    fn();
  };

  const navBtnClass = (isActive: boolean, isCompact: boolean) =>
    `w-full min-h-[52px] flex items-center ${
      isCompact ? 'justify-center px-2' : 'justify-between px-4'
    } py-3 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap border ${
      isActive
        ? 'bg-emerald-500/15 text-white border-emerald-500/40'
        : 'text-zinc-300 hover:text-white hover:bg-zinc-900 border-transparent'
    }`;

  const navContent = (isCompact: boolean) => (
    <div className="flex flex-col h-full select-none">
      {/* Brand Row: Alive TV Logo */}
      <div
        className={`min-h-[66px] px-4 border-b border-zinc-800/80 flex items-center ${
          isCompact ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={() => handleAction(() => onChangeView('home'))}
          className="flex items-center gap-3 text-left group min-w-0 py-1 rounded-xl"
          title="Alive TV Home"
        >
          <img
            src="/assets/aistudio/Alive_TV_IPTV_Logo_f1057340.png"
            alt="Alive TV Logo"
            className="w-10 h-10 object-contain shrink-0 drop-shadow-sm"
          />
          {!isCompact && (
            <span className="text-lg font-extrabold tracking-tight text-white group-hover:text-emerald-400 transition-colors truncate">
              Alive TV
            </span>
          )}
        </button>

        {/* Desktop collapse toggle */}
        {!isCompact && (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden md:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <PanelLeftClose className="w-5 h-5" />
          </button>
        )}

        {/* Mobile close button */}
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="md:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Expand button when collapsed on desktop */}
      {isCompact && (
        <div className="hidden md:flex justify-center pt-3">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-900 transition-colors"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1.5">
          {!isCompact && (
            <p className="px-3 pb-1 text-xs font-medium text-zinc-500">Watch</p>
          )}

          <button
            type="button"
            onClick={() => handleAction(() => onChangeView('home'))}
            title="Home Dashboard"
            className={navBtnClass(activeView === 'home', isCompact)}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Home
                className={`w-5 h-5 shrink-0 ${
                  activeView === 'home' ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              />
              {!isCompact && <span>Home</span>}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => onChangeView('player'))}
            title="Live TV"
            className={navBtnClass(activeView === 'player', isCompact)}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Tv
                className={`w-5 h-5 shrink-0 ${
                  activeView === 'player' ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              />
              {!isCompact && <span>Live TV</span>}
            </span>
            {!isCompact && (
              <span className="font-mono tabular-nums text-xs text-zinc-400">
                {totalChannels.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => onChangeView('movies'))}
            title="Movies"
            className={navBtnClass(activeView === 'movies', isCompact)}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Film
                className={`w-5 h-5 shrink-0 ${
                  activeView === 'movies' ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              />
              {!isCompact && <span>Movies</span>}
            </span>
            {!isCompact && moviesCount > 0 && (
              <span className="font-mono tabular-nums text-xs text-zinc-400">
                {moviesCount.toLocaleString()}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => handleAction(() => onChangeView('series'))}
            title="Series"
            className={navBtnClass(activeView === 'series', isCompact)}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Clapperboard
                className={`w-5 h-5 shrink-0 ${
                  activeView === 'series' ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              />
              {!isCompact && <span>Series</span>}
            </span>
            {!isCompact && seriesCount > 0 && (
              <span className="font-mono tabular-nums text-xs text-zinc-400">
                {seriesCount.toLocaleString()}
              </span>
            )}
          </button>
        </div>

        {/* Controls */}
        <div className="space-y-1.5">
          {!isCompact && (
            <p className="px-3 pb-1 text-xs font-medium text-zinc-500">Controls</p>
          )}

          {/* VPN (triggers Chartboost Interstitial Ad Gate) */}
          <button
            type="button"
            onClick={() => handleAction(onOpenVpn)}
            title="VPN Country Switcher (VpnHood / WireGuard / OpenVPN)"
            className={`w-full min-h-[52px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-between px-4'
            } py-3 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap border ${
              vpnDetected
                ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/20'
                : 'text-zinc-200 hover:text-white hover:bg-zinc-900 border-transparent'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              {vpnDetected ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <Shield className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
              {!isCompact && (
                <span className="truncate">
                  {activeVpnCountryLabel || (vpnDetected ? 'VPN Active' : 'VPN')}
                </span>
              )}
            </span>
          </button>

          {/* Add & Combine Playlists */}
          <button
            type="button"
            onClick={() => handleAction(onOpenCustomPlaylist)}
            title="Add & Combine Playlists with Color Tags"
            className={`w-full min-h-[52px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-between px-4'
            } py-3 rounded-xl text-sm font-semibold text-zinc-200 hover:text-white hover:bg-zinc-900 transition-colors whitespace-nowrap`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <PlusCircle className="w-5 h-5 text-emerald-400 shrink-0" />
              {!isCompact && <span>Playlists</span>}
            </span>
            {!isCompact && activeSourcesCount > 0 && (
              <span className="font-mono tabular-nums text-xs text-zinc-400">
                {activeSourcesCount}
              </span>
            )}
          </button>

          {/* Connection & ISP Blockage Diagnostics */}
          <button
            type="button"
            onClick={() => handleAction(onOpenDiagnostics)}
            title="Test connection speed & pinpoint ISP blockage stage"
            className={`w-full min-h-[52px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'gap-3 px-4'
            } py-3 rounded-xl text-sm font-semibold text-zinc-200 hover:text-white hover:bg-zinc-900 transition-colors whitespace-nowrap`}
          >
            <Gauge className="w-5 h-5 text-emerald-400 shrink-0" />
            {!isCompact && <span>Blockage Test</span>}
          </button>

          {/* Settings (Themes, Palettes, Open-EPG) */}
          <button
            type="button"
            onClick={() => handleAction(onOpenSettings)}
            title="Settings: Themes, Dark/Light Mode & Open-EPG"
            className={`w-full min-h-[52px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'gap-3 px-4'
            } py-3 rounded-xl text-sm font-semibold text-zinc-200 hover:text-white hover:bg-zinc-900 transition-colors whitespace-nowrap`}
          >
            <Settings className="w-5 h-5 text-emerald-400 shrink-0" />
            {!isCompact && <span>Settings</span>}
          </button>

          {/* Revalidate Source & Stream Health */}
          <button
            type="button"
            onClick={() => handleAction(onOpenRevalidate)}
            title="Revalidate source & probe stream health"
            className={`w-full min-h-[52px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'justify-between px-4'
            } py-3 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap ${
              isValidating
                ? 'bg-emerald-500/10 text-emerald-300'
                : 'text-zinc-200 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              {isValidating ? (
                <RefreshCw className="w-5 h-5 text-emerald-400 animate-spin shrink-0" />
              ) : (
                <Activity className="w-5 h-5 text-emerald-400 shrink-0" />
              )}
              {!isCompact && <span>Revalidate</span>}
            </span>
            {!isCompact && onlinePercent !== null && onlinePercent !== undefined && !isValidating && (
              <span className="font-mono tabular-nums text-xs text-emerald-400">
                {onlinePercent}%
              </span>
            )}
          </button>

          {/* Setup Wizard */}
          <button
            type="button"
            onClick={() => handleAction(onOpenWizard)}
            title="Run Setup Wizard"
            className={`w-full min-h-[52px] flex items-center ${
              isCompact ? 'justify-center px-2' : 'gap-3 px-4'
            } py-3 rounded-xl text-sm font-semibold text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors whitespace-nowrap`}
          >
            <Wand2 className="w-5 h-5 text-zinc-400 shrink-0" />
            {!isCompact && <span>Setup Wizard</span>}
          </button>
        </div>
      </div>

      {/* Footer / Active Source + Android APK + Remote Guide */}
      <div className="p-3 border-t border-zinc-800/80 space-y-2.5">
        {!isCompact && (
          <div className="px-3 py-1.5 text-xs text-zinc-500 space-y-0.5">
            <p className="text-zinc-200 font-semibold truncate">
              {activeSourcesCount > 1
                ? `${activeSourcesCount} Combined Lists`
                : `${currentCountry.flag} ${currentCountry.name}`}
            </p>
            <p className="font-mono tabular-nums text-zinc-500">
              Alive TV · Remote Ready
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => handleAction(onOpenAndroidSource)}
          title="Download Full Edition Android TV / Firestick / Tablet Project"
          className={`w-full min-h-[52px] flex items-center justify-center gap-2.5 ${
            isCompact ? 'px-2' : 'px-4'
          } py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap`}
        >
          <Smartphone className="w-5 h-5 shrink-0" />
          {!isCompact && <span>Android / TV APK</span>}
        </button>

        <button
          type="button"
          onClick={() => handleAction(() => setShowShortcuts(true))}
          title="TV Remote & Keyboard Controls"
          className={`w-full min-h-[48px] flex items-center ${
            isCompact ? 'justify-center px-2' : 'gap-3 px-4'
          } py-2.5 rounded-xl text-sm font-medium text-zinc-300 hover:text-white hover:bg-zinc-900 transition-colors whitespace-nowrap`}
        >
          <HelpCircle className="w-5 h-5 shrink-0" />
          {!isCompact && <span>Remote Controls</span>}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile / Portrait Tablet Slim Top Bar */}
      <div className="md:hidden min-h-[60px] px-3 py-2 bg-zinc-950 border-b border-zinc-800/80 flex items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl bg-zinc-900 text-zinc-200 hover:text-white transition-colors"
            aria-label="Open navigation sidebar"
          >
            <Menu className="w-6 h-6" />
          </button>
          <button
            type="button"
            onClick={() => onChangeView('home')}
            className="flex items-center gap-2 text-base font-extrabold text-white px-2 py-1.5 rounded-xl"
          >
            <img
              src="/assets/aistudio/Alive_TV_IPTV_Logo_f1057340.png"
              alt="Alive TV"
              className="w-7 h-7 object-contain"
            />
            <span>Alive TV</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 flex items-center justify-center"
            aria-label="Settings"
          >
            <Settings className="w-5 h-5 text-emerald-400" />
          </button>
          <button
            type="button"
            onClick={() => onChangeView(activeView === 'home' ? 'player' : 'home')}
            className="min-h-[44px] px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
          >
            {activeView === 'home' ? 'Live TV' : 'Home'}
          </button>
        </div>
      </div>

      {/* Desktop / Tablet / Android TV / Firestick Left Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-zinc-950 border-r border-zinc-800/80 transition-[width] duration-200 ${
          collapsed ? 'w-20' : 'w-64'
        }`}
      >
        {navContent(collapsed)}
      </aside>

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-zinc-950 border-r border-zinc-800 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {navContent(false)}
          </aside>
        </div>
      )}

      {/* TV Remote & Keyboard Controls Modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="bg-zinc-900 border border-zinc-700/80 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2.5">
                <HelpCircle className="w-5 h-5 text-emerald-400" />
                <span>TV Remote &amp; Keyboard Controls</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between items-center py-1.5">
                <span className="text-zinc-300">Navigate Menus &amp; Cards</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-100 font-mono text-xs">
                  D-Pad / Arrows
                </kbd>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-zinc-300">Select / Open Item</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-100 font-mono text-xs">
                  OK / Enter
                </kbd>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-zinc-300">Go Back / Close Popup</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-100 font-mono text-xs">
                  Back / Esc
                </kbd>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-zinc-300">Channel Up / Down</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-100 font-mono text-xs">
                  CH +/- · PgUp/Dn
                </kbd>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-zinc-300">Play / Pause</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-100 font-mono text-xs">
                  Play/Pause · Space
                </kbd>
              </div>
              <div className="flex justify-between items-center py-1.5">
                <span className="text-zinc-300">Fullscreen / Mute</span>
                <kbd className="px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-zinc-100 font-mono text-xs">
                  F / M
                </kbd>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowShortcuts(false)}
              className="w-full min-h-[50px] py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
