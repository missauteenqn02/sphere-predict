import { Routes, Route, Navigate } from 'react-router-dom';
import { WalletProvider } from './context/WalletContext';
import { Navbar } from './components/Navbar';
import HomePage from './pages/Home';
import OnboardingPage from './pages/Onboarding';
import MarketsPage from './pages/Markets';
import MarketDetailPage from './pages/MarketDetail';
import MyBetsPage from './pages/MyBets';
import ResolutionLogPage from './pages/ResolutionLog';

export default function App() {
  return (
    <WalletProvider>
      <div className="min-h-screen">
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/markets" element={<MarketsPage />} />
            <Route path="/markets/:id" element={<MarketDetailPage />} />
            <Route path="/my-bets" element={<MyBetsPage />} />
            <Route path="/resolution-log" element={<ResolutionLogPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </WalletProvider>
  );
}
