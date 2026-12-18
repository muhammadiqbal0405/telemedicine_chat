import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Eye, EyeOff, Lock, Mail } from 'lucide-react';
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
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#2563EB] flex items-center justify-center text-white">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#172554]">TeleMed Hybrid System</h1>
            <p className="text-xs text-slate-500">Purwarupa Skripsi Client-Server & WebSocket</p>
          </div>
        </div>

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

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 transition"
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
          <Link to="/register" className="text-[#2563EB] font-medium hover:underline">
            Daftar Pasien / Dokter
          </Link>
        </p>
      </div>
    </div>
  );
}
