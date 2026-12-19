import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import EventGalleryPage from './pages/EventGalleryPage';
import GuestGalleryPage from './pages/GuestGalleryPage';
import SinglePhotoPage from './pages/SinglePhotoPage';
import { CameraLoader } from './components/BrandMark';

const KioskPage = lazy(() => import('./pages/KioskPage'));

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Suspense
          fallback={
            <div className="min-h-[100dvh] bg-[#09090B] flex items-center justify-center">
              <CameraLoader size="lg" />
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<AuthPage />} />
            <Route path="/login" element={<Navigate to="/" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/dashboard/events/:eventId" element={<EventGalleryPage />} />
            <Route path="/dashboard/events/:eventId/kiosk" element={<KioskPage />} />
            <Route path="/g/:slug" element={<GuestGalleryPage />} />
            <Route path="/p/:photoId" element={<SinglePhotoPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
}
