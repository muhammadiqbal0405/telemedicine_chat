import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getHomePathForRole } from '../routes/ProtectedRoute';

export default function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      addToast(`Selamat datang, ${user.name}`, 'success');
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      addToast(err.response?.data?.message || 'Login gagal. Periksa email dan kata sandi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword('TelemedResearch!2026');
    setSubmitting(true);
    try {
      const user = await login(demoEmail, 'TelemedResearch!2026');
      addToast(`Selamat datang, ${user.name}`, 'success');
      navigate(getHomePathForRole(user.role));
    } catch (err) {
      addToast(err.response?.data?.message || 'Login gagal. Periksa email dan kata sandi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-2">
        {/* Left Healthcare Illustration Panel */}
        <div className="hidden md:flex flex-col justify-between p-8 bg-gradient-to-br from-[#0D9488] to-[#115E59] text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
              <Activity className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">MediConnect</h1>
              <p className="text-xs text-teal-100">Telemedicine Chat System</p>
            </div>
          </div>
          <div className="space-y-3">
            <h2 className="text-2xl font-bold leading-snug">
              Konsultasi Kesehatan Real-Time yang Andal
            </h2>
            <p className="text-xs text-teal-100 leading-relaxed">
              Purwarupa penelitian arsitektur Hybrid Client-Server (REST API + Socket.IO) dengan pemulihan pesan otomatis berbasis sequence number.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-teal-100">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>Terenkripsi HTTPS/WSS • Data Simulasi Penelitian</span>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-6 md:hidden">
            <div className="w-10 h-10 rounded-xl bg-[#0D9488] flex items-center justify-center text-white">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0F172A] dark:text-white">MediConnect</h1>
              <p className="text-xs text-slate-500">Telemedicine Chat System</p>
            </div>
          </div>
          <h2 className="text-lg font-bold text-[#0F172A] dark:text-white mb-1">Masuk ke Akun</h2>
          <p className="text-xs text-slate-500 mb-5">Gunakan email terdaftar atau akun uji penelitian.</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@telemed-research.local"
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kata Sandi</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 focus:outline-none"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400 cursor-pointer">
              <input type="checkbox" className="rounded border-slate-300" />
              Ingat saya
            </label>
            <Link to="/forgot-password" className="text-[#0D9488] font-medium hover:underline">
              Lupa kata sandi?
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-semibold hover:bg-teal-700 disabled:opacity-50 transition"
          >
            {submitting ? 'Memproses...' : 'Masuk ke Sistem'}
          </button>
        </form>

        <div className="mt-5 pt-5 border-t border-slate-200">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-2">
            Akun Uji Penelitian (Data Fiktif)
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickLogin('admin@telemed-research.local')}
              className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium disabled:opacity-50"
            >
              Admin
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickLogin('doctor1@telemed-research.local')}
              className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium disabled:opacity-50"
            >
              Dokter 1
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => quickLogin('patient1@telemed-research.local')}
              className="px-2 py-1.5 text-xs rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 font-medium disabled:opacity-50"
            >
              Pasien 1
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          Belum memiliki akun?{' '}
          <Link to="/register" className="text-[#0D9488] font-medium hover:underline">
            Daftar Pasien / Dokter
          </Link>
        </p>
        </div>
      </div>
    </div>
  );
}
