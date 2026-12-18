import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute, { getHomePathForRole } from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import UserManagementPage from './pages/admin/UserManagementPage';
import ScheduleManagementPage from './pages/admin/ScheduleManagementPage';
import ConsultationManagementPage from './pages/admin/ConsultationManagementPage';
import ResearchDashboardPage from './pages/admin/ResearchDashboardPage';
import ExperimentManagementPage from './pages/admin/ExperimentManagementPage';
import ExperimentLogsPage from './pages/admin/ExperimentLogsPage';
import SystemSettingsPage from './pages/admin/SystemSettingsPage';

import DoctorDashboardPage from './pages/doctor/DoctorDashboardPage';
import DoctorPatientsPage from './pages/doctor/DoctorPatientsPage';

import PatientDashboardPage from './pages/patient/PatientDashboardPage';
import DoctorDirectoryPage from './pages/patient/DoctorDirectoryPage';
import DoctorDetailPage from './pages/patient/DoctorDetailPage';
import AppointmentBookingPage from './pages/patient/AppointmentBookingPage';

import ChatConsultationPage from './pages/shared/ChatConsultationPage';
import ConsultationsListPage from './pages/shared/ConsultationsListPage';
import MedicalRecordsPage from './pages/shared/MedicalRecordsPage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-500 text-sm">
        Memuat aplikasi...
      </div>
    );
  }
  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[#F8FAFC] text-slate-600 text-sm p-4 text-center">
        <p>Gagal terhubung ke server autentikasi (`rest-api`).</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-medium hover:bg-blue-700"
        >
          Muat Ulang
        </button>
      </div>
    );
  }
  return <Navigate to={getHomePathForRole(user.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<RootRedirect />} />
            <Route path="/register" element={<RootRedirect />} />

            {/* ADMIN ROUTES */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="users" element={<UserManagementPage key="all-users" />} />
              <Route path="doctors" element={<UserManagementPage key="doctors-only" defaultRoleFilter="doctor" />} />
              <Route path="schedules" element={<ScheduleManagementPage />} />
              <Route path="consultations" element={<ConsultationManagementPage />} />
              <Route path="research" element={<ResearchDashboardPage />} />
              <Route path="experiments" element={<ExperimentManagementPage />} />
              <Route path="logs" element={<ExperimentLogsPage />} />
              <Route path="settings" element={<SystemSettingsPage />} />
            </Route>

            {/* DOCTOR ROUTES */}
            <Route
              path="/doctor"
              element={
                <ProtectedRoute allowedRoles={['doctor']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DoctorDashboardPage />} />
              <Route path="schedules" element={<ScheduleManagementPage />} />
              <Route path="patients" element={<DoctorPatientsPage />} />
              <Route path="consultations" element={<ConsultationsListPage key="doc-active" filterType="active" />} />
              <Route path="chat" element={<ChatConsultationPage />} />
              <Route path="chat/:conversationId" element={<ChatConsultationPage />} />
              <Route path="history" element={<ConsultationsListPage key="doc-history" filterType="history" />} />
              <Route path="medical-records" element={<MedicalRecordsPage />} />
            </Route>

            {/* PATIENT ROUTES */}
            <Route
              path="/patient"
              element={
                <ProtectedRoute allowedRoles={['patient']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PatientDashboardPage />} />
              <Route path="doctors" element={<DoctorDirectoryPage />} />
              <Route path="doctors/:doctorId" element={<DoctorDetailPage />} />
              <Route path="booking" element={<AppointmentBookingPage />} />
              <Route path="consultations" element={<ConsultationsListPage key="pat-active" filterType="active" />} />
              <Route path="chat" element={<ChatConsultationPage />} />
              <Route path="chat/:conversationId" element={<ChatConsultationPage />} />
              <Route path="history" element={<ConsultationsListPage key="pat-history" filterType="history" />} />
              <Route path="medical-records" element={<MedicalRecordsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
