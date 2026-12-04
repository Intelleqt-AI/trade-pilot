import { Toaster } from '@/components/ui/toaster';
import { Toaster as Sonner } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useMessagingSocket } from '@/hooks/useMessagingSocket';
import { useFaviconTheme } from '@/hooks/useFaviconTheme';
import CustomerDashboard from './pages/CustomerDashboard';
import TradeRegistration from './pages/TradeRegistration';
import CustomerRegistration from './pages/CustomerRegistration';
import HomeownerOnboarding from './pages/HomeownerOnboarding';
import HomeownerLayout from './layouts/HomeownerLayout';
import HomeImprovement from './pages/homeowner/HomeImprovement';
import HomeownerMessages from './pages/homeowner/Messages';
import HomeownerNotifications from './pages/homeowner/Notifications';
import HomeownerSettings from './pages/homeowner/Settings';
import Login from './pages/Login';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Profile from './pages/Profile';
import VerifyEmail from './pages/VerifyEmail';
import NotFound from './pages/NotFound';
import Tracking from '@/components/shared/Tracking';
import TradeCRMLayout from './layouts/TradeCRMLayout';
import Dashboard from './pages/trade-crm/Dashboard';
import JobMarket from './pages/trade-crm/JobMarket';
import MyJobs from './pages/trade-crm/MyJobs';
import MyLeads from './pages/trade-crm/MyLeads';
import Messages from './pages/trade-crm/Messages';
import Credits from './pages/trade-crm/Credits';
import CreditSuccess from './pages/trade-crm/CreditSuccess';
import TradeCRMProfile from './pages/trade-crm/TradeCRMProfile';
import TradeSupport from './pages/trade-crm/TradeSupport';
import AccountSettings from './pages/trade-crm/AccountSettings';

// Non-visual — connects the real-time chat push socket once a user is
// logged in (useAuth is a standalone hook here, no provider needed). Must
// render inside QueryClientProvider (mounted in main.tsx), which it is.
const MessagingSocket = () => {
  useMessagingSocket();
  return null;
};

const App = () => {
  useFaviconTheme();
  return (
  <TooltipProvider>
    <MessagingSocket />
    <Toaster />
    <Sonner />
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Tracking />
        <Routes>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/dashboard" element={<Navigate to="/homeowner/dashboard" replace />} />
          <Route path="/homeowner/onboarding" element={<HomeownerOnboarding />} />
          <Route path="/homeowner" element={<HomeownerLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<CustomerDashboard />} />
            <Route path="improvements" element={<HomeImprovement />} />
            <Route path="messages" element={<HomeownerMessages />} />
            <Route path="notifications" element={<HomeownerNotifications />} />
            <Route path="settings" element={<HomeownerSettings />} />
          </Route>
          <Route path="/trades-crm" element={<TradeCRMLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="job-market" element={<JobMarket />} />
            <Route path="jobs" element={<MyJobs />} />
            <Route path="leads" element={<MyLeads />} />
            <Route path="messages" element={<Messages />} />
            <Route path="credits" element={<Credits />} />
            <Route path="credits/success" element={<CreditSuccess />} />
            <Route path="credits/cancel" element={<Navigate to="/trades-crm/credits?canceled=1" replace />} />
            <Route path="profile" element={<TradeCRMProfile />} />
            <Route path="account-settings" element={<AccountSettings />} />
            <Route path="support" element={<TradeSupport />} />
          </Route>
          <Route path="/trades/join" element={<TradeRegistration />} />
          <Route path="/join" element={<CustomerRegistration />} />
          <Route path="/login" element={<Login />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
    </BrowserRouter>
  </TooltipProvider>
  );
};

export default App;
