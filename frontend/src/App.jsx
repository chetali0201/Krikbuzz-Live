import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { MatchProvider } from './context/MatchContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import LiveMatchCentrePage from './pages/LiveMatchCentrePage';
import PredictionsPage from './pages/PredictionsPage';
import LeaderboardPage from './pages/LeaderboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import ProfilePage from './pages/ProfilePage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <MatchProvider>
          <div className="min-h-screen flex flex-col bg-navy-950 text-slate-100">
            <Navbar />
            <div className="flex-1">
              <Routes>
                <Route path="/" element={<LiveMatchCentrePage />} />
                <Route path="/predictions" element={<PredictionsPage />} />
                <Route path="/leaderboard" element={<LeaderboardPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route
                  path="/profile"
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <ProtectedRoute requireAdmin>
                      <AdminDashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </div>
            <footer className="border-t border-navy-800 bg-navy-950 py-4 mt-8">
              <div className="mx-auto max-w-[1440px] px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>&copy; {new Date().getFullYear()} Krikbuzz Live &middot; Real-time simulated cricket match centre</span>
                <span className="font-mono">Match ID: demo</span>
              </div>
            </footer>
          </div>
        </MatchProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
