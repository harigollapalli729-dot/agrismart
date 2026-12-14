import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { LangProvider } from './context/LangContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/layout/AppLayout';
import { LandingPage } from './pages/public/LandingPage';
import { LoginPage, RegisterPage, PrivacyPage, TermsPage } from './pages/public/AuthPages';
import { FarmerDashboard } from './pages/farmer/FarmerDashboard';
import { LandsPage } from './pages/farmer/LandsPage';
import { CropsPage } from './pages/farmer/CropsPage';
import { RecommendationsPage } from './pages/farmer/RecommendationsPage';
import { WeatherPage } from './pages/farmer/WeatherPage';
import { IrrigationPage } from './pages/farmer/IrrigationPage';
import { CropHealthPage } from './pages/farmer/CropHealthPage';
import { MarketPricesPage } from './pages/farmer/MarketPricesPage';
import { FinancePage } from './pages/farmer/FinancePage';
import { SchemesPage } from './pages/farmer/SchemesPage';
import { NotificationsPage } from './pages/farmer/NotificationsPage';
import { ReportsPage } from './pages/farmer/ReportsPage';
import { ProfilePage } from './pages/farmer/ProfilePage';
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminFarmersPage } from './pages/admin/AdminFarmersPage';
import { AdminCropsPage } from './pages/admin/AdminCropsPage';
import { AdminMarketPage } from './pages/admin/AdminMarketPage';
import { AdminSchemesPage } from './pages/admin/AdminSchemesPage';
import { AdminAnnouncementsPage, AdminAuditLogsPage, AdminSettingsPage } from './pages/admin/AdminOperationsPages';

function ProtectedRoute({ role, children }: { role?: 'farmer' | 'admin'; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-stone-500">Loading AgriSmart...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role && !(role === 'farmer' && user.role === 'admin')) {
    return <Navigate to={user.role === 'admin' ? '/admin/dashboard' : '/farmer/dashboard'} replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <ThemeProvider>
      <LangProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/register" element={<RegisterPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/terms" element={<TermsPage />} />

                <Route path="/farmer" element={<ProtectedRoute role="farmer"><AppLayout /></ProtectedRoute>}>
                  <Route index element={<Navigate to="/farmer/dashboard" replace />} />
                  <Route path="dashboard" element={<FarmerDashboard />} />
                  <Route path="lands" element={<LandsPage />} />
                  <Route path="crops" element={<CropsPage />} />
                  <Route path="recommendations" element={<RecommendationsPage />} />
                  <Route path="weather" element={<WeatherPage />} />
                  <Route path="irrigation" element={<IrrigationPage />} />
                  <Route path="crop-health" element={<CropHealthPage />} />
                  <Route path="market-prices" element={<MarketPricesPage />} />
                  <Route path="finance" element={<FinancePage />} />
                  <Route path="schemes" element={<SchemesPage />} />
                  <Route path="notifications" element={<NotificationsPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                  <Route path="profile" element={<ProfilePage />} />
                </Route>

                <Route path="/admin" element={<ProtectedRoute role="admin"><AppLayout /></ProtectedRoute>}>
                  <Route index element={<Navigate to="/admin/dashboard" replace />} />
                  <Route path="dashboard" element={<AdminDashboard />} />
                  <Route path="farmers" element={<AdminFarmersPage />} />
                  <Route path="crops" element={<AdminCropsPage />} />
                  <Route path="market-prices" element={<AdminMarketPage />} />
                  <Route path="schemes" element={<AdminSchemesPage />} />
                  <Route path="announcements" element={<AdminAnnouncementsPage />} />
                  <Route path="audit-logs" element={<AdminAuditLogsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                  <Route path="reports" element={<ReportsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LangProvider>
    </ThemeProvider>
  );
}
