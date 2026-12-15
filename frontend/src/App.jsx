import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, ROLES } from './context/AuthContext';
import { ProtectedRoute } from './components/Common/ProtectedRoute';
import { ErrorBoundary } from './components/Common/ErrorBoundary';
import { AppLayout } from './components/Layout/AppLayout';
import { LandingPage } from './pages/Landing/LandingPage';
import { CustomerList } from './pages/Customers/CustomerList';
import { CustomerDetail } from './pages/Customers/CustomerDetail';
import { GaitSessions } from './pages/Sessions/GaitSessions';
import { MyProfile } from './pages/CustomerPortal/MyProfile';
import { MyScan } from './pages/CustomerPortal/MyScan';
import { BuyDevice } from './pages/CustomerPortal/BuyDevice';
import { NotFound } from './pages/NotFound';

// Public Landing & Auth Route handler
const PublicLandingRoute = ({ initialAuthOpen = false }) => {
  const { isAuthenticated, isCustomer } = useAuth();
  if (isAuthenticated) {
    return isCustomer ? <Navigate to="/my-profile" replace /> : <Navigate to="/patients" replace />;
  }
  return <LandingPage initialAuthOpen={initialAuthOpen} />;
};

export function App() {
  return (
    <AuthProvider>
      <ErrorBoundary>
        <BrowserRouter>
          <Routes>
            {/* Public Landing Page & Auth Modal Overlay */}
            <Route path="/" element={<PublicLandingRoute initialAuthOpen={false} />} />
            <Route path="/login" element={<PublicLandingRoute initialAuthOpen={true} />} />

            {/* Protected Application Layout */}
            <Route element={<AppLayout />}>

              {/* Admin Console Routes (Admin / Seller / Clinical Operators) */}
              <Route
                path="/patients"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.CLINICIAN, ROLES.TECHNICIAN]}>
                    <CustomerList />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/patients/:id"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.CLINICIAN, ROLES.TECHNICIAN]}>
                    <CustomerDetail />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/sessions"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.ADMIN, ROLES.CLINICIAN, ROLES.TECHNICIAN]}>
                    <GaitSessions />
                  </ProtectedRoute>
                }
              />

              {/* Customer / Buyer Routes: Page 1 (Profile & History) + Page 2 (Dedicated Scan Page) */}
              <Route
                path="/my-profile"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
                    <MyProfile />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/my-scan"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
                    <MyScan />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/buy-device"
                element={
                  <ProtectedRoute allowedRoles={[ROLES.CUSTOMER]}>
                    <BuyDevice />
                  </ProtectedRoute>
                }
              />

              {/* 404 Catch-All */}
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ErrorBoundary>
    </AuthProvider>
  );
}

export default App;
