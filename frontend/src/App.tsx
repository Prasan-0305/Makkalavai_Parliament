import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ensureSocket } from './lib/socket';
import { Layout } from './components/Layout';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { LiveHousePage } from './pages/LiveHousePage';
import { AllMPsPage } from './pages/AllMPsPage';
import { MPProfilePage } from './pages/MPProfilePage';
import { SeatingMapPage } from './pages/SeatingMapPage';
import { LiveTranslationPage } from './pages/LiveTranslationPage';
import { SpeechArchivesPage } from './pages/SpeechArchivesPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { LoginPage } from './pages/LoginPage';
import { AboutPage } from './pages/AboutPage';

export const App: React.FC = () => {
  useEffect(() => {
    ensureSocket();
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/live/lok-sabha" element={<LiveHousePage houseCode="LOK_SABHA" />} />
          <Route path="/live/rajya-sabha" element={<LiveHousePage houseCode="RAJYA_SABHA" />} />
          <Route path="/mps" element={<AllMPsPage />} />
          <Route path="/mps/:id" element={<MPProfilePage />} />
          <Route path="/seating-map" element={<SeatingMapPage />} />
          <Route path="/translation" element={<LiveTranslationPage />} />
          <Route path="/archives" element={<SpeechArchivesPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
