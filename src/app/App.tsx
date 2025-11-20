// React import removed (automatic JSX runtime)
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from './routes/LoginPage';
import { MenuPage } from './routes/MenuPage';
import { GalleryPage } from './routes/GalleryPage';
import { PeopleManagementPage } from './routes/PeopleManagementPage';
import { SettingsPage } from './routes/SettingsPage';
import { AccountSettingsPage } from './routes/AccountSettingsPage';
import { perfLogger } from '@/shared/utils/perf';
import { authService } from '@/modules/auth/authService';

// Protected Route Wrapper
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  perfLogger.mark('app-render');
  return (
    <Routes>
      {/* Public Routes */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Protected Routes */}
      <Route path="/menu" element={<ProtectedRoute><MenuPage /></ProtectedRoute>} />
      <Route path="/gallery" element={<ProtectedRoute><GalleryPage /></ProtectedRoute>} />
      <Route path="/people" element={<ProtectedRoute><PeopleManagementPage /></ProtectedRoute>} />
      <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

      {/* Account settings for login system */}
      <Route path="/account" element={<ProtectedRoute><AccountSettingsPage /></ProtectedRoute>} />

      {/* Fallback */}
      <Route path="*" element={<div style={{ padding: '20px', textAlign: 'center' }}>找不到頁面</div>} />
    </Routes>
  );
}
