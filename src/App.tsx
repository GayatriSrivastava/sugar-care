import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { SugarTrackerPage } from './pages/SugarTrackerPage';
import { MealsPage } from './pages/MealsPage';
import { MealTimetablePage } from './pages/MealTimetablePage';
import { MedicinesPage } from './pages/MedicinesPage';
import { FamilyDashboardPage } from './pages/FamilyDashboardPage';
import { FamilyConnectPage } from './pages/FamilyConnectPage';
import { RemindersPage } from './pages/RemindersPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-primary font-semibold">
        Loading SugarCare...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<HomePage />} />
            <Route path="sugar" element={<SugarTrackerPage />} />
            <Route path="meals" element={<MealsPage />} />
            <Route path="timetable" element={<MealTimetablePage />} />
            <Route path="medicines" element={<MedicinesPage />} />
            <Route path="family" element={<FamilyDashboardPage />} />
            <Route path="family-connect" element={<FamilyConnectPage />} />
            <Route path="reminders" element={<RemindersPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="profile" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
