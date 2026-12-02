import React from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { AppPrefsProvider } from '@/hooks/useAppPrefs';
import { Layout } from '@/components/Layout';
import { HomePage } from '@/pages/HomePage';
import { CapturePage } from '@/pages/CapturePage';
import { ConfirmPage } from '@/pages/ConfirmPage';
import { VerdictPage } from '@/pages/VerdictPage';
import { MeterCheckPage } from '@/pages/MeterCheckPage';
import { ComplaintPage } from '@/pages/ComplaintPage';
import { CasesPage, VerifyPage } from '@/pages/CasesAndVerifyPages';
import { HistoryPage } from '@/pages/HistoryPage';
import { CloudProofPage, SettingsPage } from '@/pages/CloudProofAndSettingsPages';

export const App: React.FC = () => {
  return (
    <AppPrefsProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/capture" element={<CapturePage />} />
            <Route path="/confirm/:billId" element={<ConfirmPage />} />
            <Route path="/verdict/:billId" element={<VerdictPage />} />
            <Route path="/meter/:billId" element={<MeterCheckPage />} />
            <Route path="/complaint/:caseId" element={<ComplaintPage />} />
            <Route path="/cases" element={<CasesPage />} />
            <Route path="/verify/:caseId" element={<VerifyPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/cloud-proof" element={<CloudProofPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </AppPrefsProvider>
  );
};

export default App;
