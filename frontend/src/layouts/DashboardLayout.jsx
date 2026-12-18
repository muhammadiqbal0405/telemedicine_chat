import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Stethoscope,
  CalendarClock,
  MessageSquare,
  FlaskConical,
  BarChart3,
  ScrollText,
  Settings,
  ClipboardList,
  History,
  FileHeart,
  LogOut,
  Menu,
  X,
  Activity,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getDeviceId } from '../services/deviceId';

const NAV_BY_ROLE = {
  admin: [
    { to: '/admin', label: 'Dashboard Admin', icon: LayoutDashboard, end: true },
    { to: '/admin/research', label: 'Research Dashboard', icon: BarChart3 },
    { to: '/admin/experiments', label: 'Experiment Management', icon: FlaskConical },
    { to: '/admin/logs', label: 'Experiment Logs', icon: ScrollText },
    { to: '/admin/users', label: 'User Management', icon: Users },
    { to: '/admin/doctors', label: 'Doctor Management', icon: Stethoscope },
    { to: '/admin/schedules', label: 'Schedule Management', icon: CalendarClock },
    { to: '/admin/consultations', label: 'Consultation Management', icon: ClipboardList },
    { to: '/admin/settings', label: 'System Settings', icon: Settings },
  ],
  doctor: [
    { to: '/doctor', label: 'Dashboard Dokter', icon: LayoutDashboard, end: true },
    { to: '/doctor/schedules', label: 'Jadwal Praktik', icon: CalendarClock },
    { to: '/doctor/patients', label: 'Daftar Pasien', icon: Users },
    { to: '/doctor/consultations', label: 'Daftar Konsultasi', icon: ClipboardList },
    { to: '/doctor/chat', label: 'Chat Konsultasi', icon: MessageSquare },
    { to: '/doctor/history', label: 'Riwayat Konsultasi', icon: History },
    { to: '/doctor/medical-records', label: 'Rekam Medis', icon: FileHeart },
  ],
  patient: [
    { to: '/patient', label: 'Dashboard Pasien', icon: LayoutDashboard, end: true },
    { to: '/patient/doctors', label: 'Direktori Dokter', icon: Stethoscope },
    { to: '/patient/booking', label: 'Booking Konsultasi', icon: CalendarClock },
    { to: '/patient/consultations', label: 'Konsultasi Aktif', icon: ClipboardList },
    { to: '/patient/chat', label: 'Chat Konsultasi', icon: MessageSquare },
    { to: '/patient/history', label: 'Riwayat Konsultasi', icon: History },
    { to: '/patient/medical-records', label: 'Rekam Medis', icon: FileHeart },
  ],
};

export default function DashboardLayout() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const handleSwitchRole = async (email, targetPath) => {
    try {
      await login(email, 'TelemedResearch!2026');
      navigate(targetPath);
    } catch {
      // ignore
    }
  };

  const roleLabels = {
    admin: 'Administrator & Peneliti',
    doctor: 'Dokter Konsultan',
    patient: 'Pasien',
  };

  const renderLinks = () => (
    <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin">
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-[#2563EB] text-white shadow-sm'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#172554] text-white shrink-0">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center">
            <Activity className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold tracking-tight truncate">TeleMed Hybrid</p>
            <p className="text-[10px] text-blue-200 truncate">Skripsi Research System</p>
          </div>
        </div>
        {renderLinks()}
        <div className="p-4 border-t border-white/10 text-xs text-blue-200">
          <p className="truncate font-medium text-white">{user?.name}</p>
          <p className="truncate opacity-80">{roleLabels[user?.role]}</p>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-[#172554] text-white flex flex-col z-50">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-blue-400" />
                <span className="font-bold text-sm">TeleMed Hybrid</span>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="p-1 text-slate-300 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Buka navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-sm sm:text-base font-semibold text-[#172554]">
                {roleLabels[user?.role] || 'Telemedicine Portal'}
              </h1>
              <p className="text-[11px] text-slate-500 hidden sm:block">
                Device Session: <span className="font-mono">{getDeviceId()}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:block text-right">
              <p className="text-sm font-medium text-[#1E293B]">{user?.name}</p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleSwitchRole('admin@telemed-research.local', '/admin')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                  user?.role === 'admin'
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole('doctor1@telemed-research.local', '/doctor')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                  user?.role === 'doctor'
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Dokter
              </button>
              <button
                type="button"
                onClick={() => handleSwitchRole('patient1@telemed-research.local', '/patient')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                  user?.role === 'patient'
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                Pasien
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
