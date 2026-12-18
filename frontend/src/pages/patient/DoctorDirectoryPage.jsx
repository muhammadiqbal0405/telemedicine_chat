import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Stethoscope, ArrowRight } from 'lucide-react';
import { doctorsApi } from '../../services/api';

export default function DoctorDirectoryPage() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');

  const loadDoctors = useCallback(async () => {
    const res = await doctorsApi.list({ search: search || undefined });
    setDoctors(res.data || []);
  }, [search]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172554]">Direktori Dokter</h2>
        <p className="text-sm text-slate-500">Pilih dokter dan lihat jadwal konsultasi yang tersedia.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari nama dokter atau spesialisasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {doctors.map((doc) => (
          <div key={doc.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-[#172554]">{doc.name}</h3>
                  <p className="text-xs text-[#2563EB] font-medium">{doc.specialization || 'Dokter Umum'}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{doc.strNumber || 'STR Fiktif Penelitian'}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 mt-3 line-clamp-3">
                {doc.bio || 'Dokter konsultan telemedis untuk simulasi konsultasi klinis.'}
              </p>
            </div>
            <Link
              to={`/patient/doctors/${doc.id}`}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-blue-700"
            >
              Lihat Profil & Jadwal <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
