import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Search, UserCheck, UserX, Edit2 } from 'lucide-react';
import { usersApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import Badge from '../../components/Badge';
import Modal from '../../components/Modal';

export default function UserManagementPage({ defaultRoleFilter = '' }) {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState(defaultRoleFilter);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: defaultRoleFilter || 'patient',
    specialization: '',
    strNumber: '',
    phone: '',
    isActive: true,
  });

  const loadUsers = useCallback(async () => {
    try {
      const res = await usersApi.list({
        role: roleFilter || undefined,
        search: search || undefined,
      });
      setUsers(res.data || []);
    } catch {
      addToast('Gagal memuat daftar pengguna.', 'error');
    }
  }, [roleFilter, search, addToast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingUser(null);
    setForm({
      name: '',
      email: '',
      password: '',
      role: defaultRoleFilter || 'patient',
      specialization: '',
      strNumber: '',
      phone: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      specialization: u.specialization || '',
      strNumber: u.strNumber || '',
      phone: u.phone || '',
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingUser) {
        const payload = { ...form };
        delete payload.email;
        if (!payload.password) delete payload.password;
        await usersApi.update(editingUser.id, payload);
        addToast('Pengguna diperbarui.', 'success');
      } else {
        await usersApi.create(form);
        addToast('Pengguna baru ditambahkan.', 'success');
      }
      setModalOpen(false);
      loadUsers();
    } catch (err) {
      addToast(err.response?.data?.message || 'Gagal menyimpan pengguna.', 'error');
    }
  };

  const toggleActive = async (u) => {
    try {
      await usersApi.update(u.id, { isActive: !u.isActive });
      addToast(`Akun ${u.name} ${!u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`, 'success');
      loadUsers();
    } catch {
      addToast('Gagal mengubah status akun.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#172554]">
            {defaultRoleFilter === 'doctor' ? 'Manajemen Dokter' : 'Manajemen Pengguna'}
          </h2>
          <p className="text-sm text-slate-500">Kelola akun fiktif penelitian, peran, dan status aktif.</p>
        </div>
        <button
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Tambah {defaultRoleFilter === 'doctor' ? 'Dokter' : 'Pengguna'}
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Cari nama, email, atau spesialisasi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        {!defaultRoleFilter && (
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="">Semua Peran</option>
            <option value="admin">Admin</option>
            <option value="doctor">Dokter</option>
            <option value="patient">Pasien</option>
          </select>
        )}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Nama</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Peran</th>
              <th className="px-4 py-3">Info Tambahan</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-medium text-[#1E293B]">{u.name}</td>
                <td className="px-4 py-3 text-slate-600">{u.email}</td>
                <td className="px-4 py-3">
                  <Badge variant={u.role === 'admin' ? 'navy' : u.role === 'doctor' ? 'blue' : 'slate'}>
                    {u.role}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {u.specialization ? `${u.specialization} (${u.strNumber || '-'})` : u.phone || '-'}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={u.isActive ? 'green' : 'red'}>{u.isActive ? 'Aktif' : 'Nonaktif'}</Badge>
                </td>
                <td className="px-4 py-3 text-right space-x-2">
                  <button
                    onClick={() => openEditModal(u)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border border-slate-200 hover:bg-slate-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    onClick={() => toggleActive(u)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-lg border ${
                      u.isActive
                        ? 'border-red-200 text-[#DC2626] hover:bg-red-50'
                        : 'border-emerald-200 text-[#16A34A] hover:bg-emerald-50'
                    }`}
                  >
                    {u.isActive ? <UserX className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                    {u.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingUser ? 'Ubah Pengguna' : 'Tambah Pengguna Baru'}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Nama *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          {!editingUser && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Kata Sandi {editingUser ? '(opsional)' : '*'}
              </label>
              <input
                type="password"
                required={!editingUser}
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Peran</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="patient">Pasien</option>
                <option value="doctor">Dokter</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          {form.role === 'doctor' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Spesialisasi</label>
                <input
                  type="text"
                  value={form.specialization}
                  onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">No. STR (Fiktif)</label>
                <input
                  type="text"
                  value={form.strNumber}
                  onChange={(e) => setForm({ ...form, strNumber: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm rounded-lg border border-slate-300">
              Batal
            </button>
            <button type="submit" className="px-4 py-2 text-sm rounded-lg bg-[#2563EB] text-white font-medium hover:bg-blue-700">
              Simpan
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
