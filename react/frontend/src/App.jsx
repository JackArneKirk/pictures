import './App.css';
import { BrowserRouter, Routes, Route, Navigate, Outlet, NavLink, useLocation } from 'react-router-dom';
import LoginPage from './LoginPage';
import React, { useEffect } from 'react';
import PhotoPage from './PhotoPage';
import MapPage from './MapPage';
import PeoplePage from './PeoplePage';
import CollectionsPage from './CollectionsPage';
import CollectionDetailPage from './CollectionDetailPage';
import AdvancedBulkUpload from './AdvancedBulkUpload';
import AccountPage from './AccountPage';
import SidebarMenu from './components/ui/SidebarMenu';
import { isAuthenticated } from './util/auth';

const STORAGE_KEY = 'photo-app-account-settings';

function shadeHexColor(hex, amount) {
  const safeHex = hex.replace('#', '');
  const normalized = safeHex.length === 3
    ? safeHex.split('').map((char) => char + char).join('')
    : safeHex;

  const value = Number.parseInt(normalized, 16);
  const r = Math.max(0, Math.min(255, (value >> 16) * (1 - amount)));
  const g = Math.max(0, Math.min(255, (((value >> 8) & 0xff) * (1 - amount))));
  const b = Math.max(0, Math.min(255, ((value & 0xff) * (1 - amount))));

  return `#${[r, g, b]
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`;
}

function applyThemeFromSavedSettings() {
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    return;
  }

  try {
    const parsed = JSON.parse(saved);
    const color = parsed.backgroundColor || '#f8d7e9';
    document.documentElement.style.setProperty('--theme-color', color);
    document.documentElement.style.setProperty('--theme-color-dark', shadeHexColor(color, 0.58));
  } catch (error) {
    console.warn('Could not apply saved theme colour', error);
  }
}

function ProtectedRoute() {
  const location = useLocation();

  if (!isAuthenticated()) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" replace state={{ from }} />;
  }

  return <Outlet />;
}

function AppLayout() {
  return (
    <div className="app-layout">
      <SidebarMenu />
      <main className="app-content">
        <div className="app-header">
          <NavLink to="/account" className="account-button">
            Account
          </NavLink>
        </div>
        <div className="app-page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

function App() {
  useEffect(() => {
    applyThemeFromSavedSettings();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Navigate to={isAuthenticated() ? '/photos' : '/login'} replace />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/photos" element={<PhotoPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/people" element={<PeoplePage />} />
            <Route path="/people/:personId" element={<PhotoPage />} />
            <Route path="/collections" element={<CollectionsPage />} />
            <Route path="/collections/:collectionId" element={<CollectionDetailPage />} />
            <Route path="/advanced-upload" element={<AdvancedBulkUpload />} />
            <Route path="/account" element={<AccountPage />} />
          </Route>
        </Route>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to={isAuthenticated() ? '/photos' : '/login'} replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
