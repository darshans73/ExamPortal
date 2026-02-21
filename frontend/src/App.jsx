/**
 * Main App Component - Routing & Auth Guard
 */
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';

// Pages
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import UsersPage from './pages/UsersPage';
import StudentsPage from './pages/StudentsPage';
import ExamsPage from './pages/ExamsPage';
import MarksEntryPage from './pages/MarksEntryPage';
import ResultsPage from './pages/ResultsPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AuditLogsPage from './pages/AuditLogsPage';
import MyResultsPage from './pages/MyResultsPage';
import ProfilePage from './pages/ProfilePage';
import VerifyResultPage from './pages/VerifyResultPage';
import NotFoundPage from './pages/NotFoundPage';

// Layout
import AppLayout from './components/layout/AppLayout';
import LoadingScreen from './components/ui/LoadingScreen';

// Protected Route component
const ProtectedRoute = ({ children, roles }) => {
  const { isAuthenticated, isLoading, user } = useAuth();

  if (isLoading) return <LoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

// Public route - redirect if already logged in
const PublicRoute = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) return <LoadingScreen />;
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;
  return children;
};

const AppRoutes = () => {
  const { user } = useAuth();
  
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
      <Route path="/verify/:uuid" element={<VerifyResultPage />} />

      {/* Protected Routes - All Roles */}
      <Route path="/" element={
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      }>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="profile" element={<ProfilePage />} />

        {/* Admin Routes */}
        <Route path="users" element={
          <ProtectedRoute roles={['admin']}>
            <UsersPage />
          </ProtectedRoute>
        } />
        <Route path="audit-logs" element={
          <ProtectedRoute roles={['admin']}>
            <AuditLogsPage />
          </ProtectedRoute>
        } />
        <Route path="analytics" element={
          <ProtectedRoute roles={['admin']}>
            <AnalyticsPage />
          </ProtectedRoute>
        } />

        {/* Admin + Faculty Routes */}
        <Route path="students" element={
          <ProtectedRoute roles={['admin', 'faculty']}>
            <StudentsPage />
          </ProtectedRoute>
        } />
        <Route path="exams" element={
          <ProtectedRoute roles={['admin', 'faculty']}>
            <ExamsPage />
          </ProtectedRoute>
        } />
        <Route path="marks/:scheduleId" element={
          <ProtectedRoute roles={['admin', 'faculty']}>
            <MarksEntryPage />
          </ProtectedRoute>
        } />
        <Route path="results/:examId" element={
          <ProtectedRoute roles={['admin', 'faculty']}>
            <ResultsPage />
          </ProtectedRoute>
        } />

        {/* Student Routes */}
        <Route path="my-results" element={
          <ProtectedRoute roles={['student']}>
            <MyResultsPage />
          </ProtectedRoute>
        } />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
