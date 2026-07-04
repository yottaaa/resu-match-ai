import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { Layout } from '@/components/Layout';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { JobBoardPage } from '@/pages/JobBoardPage';
import { JobDetailPage } from '@/pages/JobDetailPage';
import { RecruiterDashboardPage } from '@/pages/RecruiterDashboardPage';
import { RecruiterJobDetailPage } from '@/pages/RecruiterJobDetailPage';
import { AuthFormPage } from '@/pages/AuthFormPage';
import { LegacyAuthRedirect } from '@/pages/LegacyAuthRedirect';
import { MyApplicationsPage } from '@/pages/MyApplicationsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<JobBoardPage />} />
            <Route path="/jobs/:id" element={<JobDetailPage />} />
            <Route path="/login" element={<AuthFormPage mode="login" />} />
            <Route path="/register" element={<AuthFormPage mode="register" />} />
            <Route path="/login/candidate" element={<LegacyAuthRedirect mode="login" role="candidate" />} />
            <Route path="/login/recruiter" element={<LegacyAuthRedirect mode="login" role="recruiter" />} />
            <Route path="/register/candidate" element={<LegacyAuthRedirect mode="register" role="candidate" />} />
            <Route path="/register/recruiter" element={<LegacyAuthRedirect mode="register" role="recruiter" />} />
            <Route
              path="/my-applications"
              element={
                <ProtectedRoute role="candidate">
                  <MyApplicationsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recruiter"
              element={
                <ProtectedRoute role="recruiter">
                  <RecruiterDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recruiter/jobs/:id"
              element={
                <ProtectedRoute role="recruiter">
                  <RecruiterJobDetailPage />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
