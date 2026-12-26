import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Stethoscope, ArrowRight, Star } from 'lucide-react';
import { doctorsApi } from '../../services/api';

export default function DoctorDirectoryPage() {
  const [doctors, setDoctors] = useState([]);
  const [search, setSearch] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [gender, setGender] = useState('');
  const [sortBy, setSortBy] = useState('');

  const loadDoctors = useCallback(async () => {
    const res = await doctorsApi.list({
      search: search || undefined,
      specialization: specialization || undefined,
      gender: gender || undefined,
      sortBy: sortBy || undefined,
    });
    setDoctors(res.data || []);
  }, [search, specialization, gender, sortBy]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">Direktori Dokter</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Cari dokter berdasarkan spesialisasi, rating, atau pengalaman.
        </p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari nama dokter atau spesialisasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 dark:bg-slate-800 rounded-lg"
          />
        </div>
        <select
          value={specialization}
          onChange={(e) => setSpecialization(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
        >
          <option value="">Semua Spesialisasi</option>
          <option value="Penyakit Dalam">Penyakit Dalam</option>
          <option value="Anak">Kesehatan Anak</option>
          <option value="Umum">Dokter Umum</option>
        </select>
        <select
          value={gender}
          onChange={(e) => setGender(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
        >
          <option value="">Semua Gender</option>
          <option value="male">Laki-laki</option>
          <option value="female">Perempuan</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800"
        >
          <option value="">Urutkan: Default</option>
          <option value="rating">Rating Tertinggi</option>
          <option value="experience">Pengalaman Terlama</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {doctors.map((doc) => (
          <div
            key={doc.id}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950 text-[#0D9488] flex items-center justify-center shrink-0">
                  <Stethoscope className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-[#0F172A] dark:text-white truncate">{doc.name}</h3>
                  <p className="text-xs text-[#0D9488] font-medium">{doc.specialization || 'Dokter Umum'}</p>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-1">
                    <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold">
                      <Star className="w-3.5 h-3.5 fill-amber-400" />
                      {doc.avgRating > 0 ? doc.avgRating : 'Baru'}
                    </span>
                    <span>({doc.reviewCount || 0} ulasan)</span>
                    <span>• {doc.experienceYears || 3} thn</span>
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 line-clamp-2">
                {doc.bio || 'Dokter konsultan telemedis untuk simulasi konsultasi klinis.'}
              </p>
            </div>
            <Link
              to={`/patient/doctors/${doc.id}`}
              className="inline-flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-[#0D9488] text-white text-xs font-semibold hover:bg-teal-700"
            >
              Lihat Profil & Jadwal <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
