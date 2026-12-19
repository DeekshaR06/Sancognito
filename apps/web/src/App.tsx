import { useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { isConfigured } from "./auth/cognito";
import { rememberNext, useAuth } from "./auth/AuthContext";
import { Shell } from "./components/Shell";
import { ButtonLink, Empty, Loading } from "./components/ui";
import { Confirm, Forgot, Login, Register } from "./pages/AuthPages";
import Assignment from "./pages/Assignment";
import Dashboard from "./pages/Dashboard";
import EventLayout, { MembersOnly, OrganizerOnly } from "./pages/EventLayout";
import Join from "./pages/Join";
import Landing from "./pages/Landing";
import NewEvent from "./pages/NewEvent";
import Onboarding from "./pages/Onboarding";
import Organizer from "./pages/Organizer";
import Overview from "./pages/Overview";
import Privacy from "./pages/Privacy";
import Recovery from "./pages/Recovery";
import Reveal from "./pages/Reveal";

function SignedIn() {
  const { user, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Loading label="Opening Sancognito" />;
  if (!user) { rememberNext(pathname); return <Navigate to="/login" replace />; }
  return <Outlet />;
}
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  if (!isConfigured) {
    return (
      <main className="mx-auto max-w-xl p-8">
        <h1 className="text-3xl">Almost ready</h1>
        <p className="mt-3">
          {import.meta.env.PROD
            ? <>Set VITE_API_URL, VITE_USER_POOL_ID and VITE_USER_POOL_CLIENT_ID in your AWS Amplify app's environment variables, then redeploy.</>
            : <>Create the file <code>apps/web/.env.local</code> with VITE_API_URL, VITE_USER_POOL_ID and VITE_USER_POOL_CLIENT_ID, then restart the app.</>}
        </p>
      </main>
    );
  }
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/register" element={<Register />} />
        <Route path="/login" element={<Login />} />
        <Route path="/confirm" element={<Confirm />} />
        <Route path="/forgot-password" element={<Forgot />} />
        <Route path="/join/:eventId/:code" element={<Join />} />
        <Route element={<SignedIn />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/events/new" element={<NewEvent />} />
          <Route path="/events/:eventId" element={<EventLayout />}>
            <Route index element={<Overview />} />
            <Route path="reveal" element={<Reveal />} />
            <Route element={<MembersOnly />}>
              <Route path="onboarding" element={<Onboarding />} />
              <Route path="assignment" element={<Assignment />} />
              <Route path="privacy" element={<Privacy />} />
            </Route>
            <Route element={<OrganizerOnly />}>
              <Route path="organizer" element={<Organizer />} />
              <Route path="recovery" element={<Recovery />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={
          <Shell title="Page not found">
            <Empty title="This page does not exist"><ButtonLink to="/" className="mt-3">Go to the front page</ButtonLink></Empty>
          </Shell>
        } />
      </Routes>
    </>
  );
}
