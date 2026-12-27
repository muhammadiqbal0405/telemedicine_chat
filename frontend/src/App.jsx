import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';
import ProtectedRoute, { getHomePathForRole } from './routes/ProtectedRoute';
import DashboardLayout from './layouts/DashboardLayout';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';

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
import ProfilePage from './pages/shared/ProfilePage';

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] text-slate-500 text-sm">
        Memuat aplikasi...
      </div>
    );
  }
  return <Navigate to={user ? getHomePathForRole(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/" element={<RootRedirect />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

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
              <Route path="profile" element={<ProfilePage />} />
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
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </ThemeProvider>
  );
}
