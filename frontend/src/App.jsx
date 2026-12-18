import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Home from './pages/Home.jsx';
import SiteLayout from './components/layout/SiteLayout.jsx';
import RequireAuth from './components/layout/RequireAuth.jsx';
import { Loading } from './components/common/Feedback.jsx';

const Explore = lazy(() => import('./pages/Explore.jsx'));
const PhotoCredits = lazy(() => import('./pages/PhotoCredits.jsx'));
const Research = lazy(() => import('./pages/Research.jsx'));
const DestinationDetails = lazy(() => import('./pages/Explore.jsx').then((module) => ({ default: module.DestinationDetails })));
const Account = lazy(() => import('./pages/Account.jsx'));
const Access = lazy(() => import('./pages/Access.jsx'));
const Privacy = lazy(() => import('./pages/Privacy.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const PlanTrip = lazy(() => import('./pages/PlanTrip.jsx'));
const TripDetails = lazy(() => import('./pages/TripDetails.jsx'));
const AITravelAssistant = lazy(() => import('./pages/AITravelAssistant.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  return (
    <Suspense fallback={<main className="shell page"><Loading /></main>}>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route index element={<Home />} />
          <Route path="explore" element={<Explore />} />
          <Route path="credits" element={<PhotoCredits />} />
          <Route path="research" element={<Research />} />
          <Route path="explore/:slug" element={<DestinationDetails />} />
          <Route path="forgot" element={<Access key="forgot" mode="forgot" />} />
          <Route path="reset" element={<Access key="reset" mode="reset" />} />
          <Route path="verify" element={<Access key="verify" mode="verify" />} />
          <Route path="privacy" element={<Privacy />} />
          <Route path="login" element={<Login />} />
          <Route path="register" element={<Register />} />
          <Route path="plan" element={<PlanTrip />} />
          <Route path="assistant" element={<AITravelAssistant />} />
          <Route element={<RequireAuth />}>
            <Route path="account" element={<Account />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="trips/:id" element={<TripDetails />} />
            <Route path="trips/:id/edit" element={<PlanTrip />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
