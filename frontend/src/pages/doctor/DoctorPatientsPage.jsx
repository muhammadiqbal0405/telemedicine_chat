import React, { useEffect, useState } from 'react';
import { usersApi } from '../../services/api';
import { ModeBadge, StatusBadge } from '../../components/Badge';

export default function DoctorPatientsPage() {
  const [patients, setPatients] = useState([]);

  useEffect(() => {
    usersApi.listDoctorPatients().then((res) => setPatients(res.data || []));
  }, []);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-[#172554]">Daftar Pasien</h2>
        <p className="text-sm text-slate-500">Pasien yang pernah atau sedang berkonsultasi dengan Anda.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Nama Pasien</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Jenis Kelamin</th>
              <th className="px-4 py-3">Konsultasi Terakhir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {patients.map((p) => {
              const last = p.patientConsultations?.[0];
              return (
                <tr key={p.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-[#1E293B]">{p.name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.email}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{p.gender || '-'}</td>
                  <td className="px-4 py-3">
                    {last ? (
                      <div className="flex items-center gap-2">
                        <ModeBadge mode={last.chatMode} />
                        <StatusBadge status={last.status} />
                      </div>
                    ) : (
                      '-'
                    )}
                  </td>
                </tr>
              );
            })}
            {patients.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-slate-400">Belum ada pasien.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
