import { Link, Route, Routes } from "react-router-dom";
import { GuestOnly, ProtectedRoute } from "./components/ProtectedRoute";
import AppLayout from "./layouts/AppLayout";

import AdminCounters from "./pages/admin/Counters";
import AdminDepartments from "./pages/admin/Departments";
import AdminDashboard from "./pages/admin/Dashboard";
import AdminReports from "./pages/admin/Reports";
import AdminStudents from "./pages/admin/Students";
import AdminTokens from "./pages/admin/Tokens";

import Landing from "./pages/public/landing";
import Login from "./pages/public/Login";
import Register from "./pages/public/Register";
import { PrivacyPolicy, TermsOfService } from "./pages/public/LegalPages";

import Profile from "./pages/shared/Profile";
import Notifications from "./pages/shared/Notifications";
import RoleHome from "./pages/shared/RoleHome";

import StaffCounters from "./pages/staff/MyCounters";
import StaffDashboard from "./pages/staff/Dashboard";
import StaffQueueHistory from "./pages/staff/QueueHistory";

import StudentDepartments from "./pages/student/Departments";
import StudentLiveQueue from "./pages/student/LiveQueue";
import StudentTokenDetail from "./pages/student/TokenDetail";
import StudentTokens from "./pages/student/Tokens";

function NotFound() {
  return (
    <main style={{ padding: "96px 24px", textAlign: "center" }}>
      <h1>Page not found</h1>
      <p style={{ color: "var(--muted)", margin: "12px 0 24px" }}>
        The page you are looking for does not exist.
      </p>
      <Link className="btn btn-primary" to="/">
        Back to home
      </Link>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
      <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      <Route path="/terms-of-service" element={<TermsOfService />} />
<Route path="/notifications" element={<Notifications />} />
      <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route path="/student" element={<ProtectedRoute roles={["student"]}><RoleHome /></ProtectedRoute>} />
        <Route path="/student/departments" element={<ProtectedRoute roles={["student"]}><StudentDepartments /></ProtectedRoute>} />
        <Route path="/student/live-queue" element={<ProtectedRoute roles={["student"]}><StudentLiveQueue /></ProtectedRoute>} />
        <Route path="/student/tokens" element={<ProtectedRoute roles={["student"]}><StudentTokens /></ProtectedRoute>} />
        <Route path="/student/tokens/:id" element={<ProtectedRoute roles={["student"]}><StudentTokenDetail /></ProtectedRoute>} />

        <Route path="/staff" element={<ProtectedRoute roles={["staff"]}><StaffDashboard /></ProtectedRoute>} />
        <Route path="/staff/counters" element={<ProtectedRoute roles={["staff"]}><StaffCounters /></ProtectedRoute>} />
        <Route path="/staff/history" element={<ProtectedRoute roles={["staff"]}><StaffQueueHistory /></ProtectedRoute>} />

        <Route path="/admin" element={<ProtectedRoute roles={["admin"]}><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/departments" element={<ProtectedRoute roles={["admin"]}><AdminDepartments /></ProtectedRoute>} />
        <Route path="/admin/counters" element={<ProtectedRoute roles={["admin"]}><AdminCounters /></ProtectedRoute>} />
        <Route path="/admin/students" element={<ProtectedRoute roles={["admin"]}><AdminStudents /></ProtectedRoute>} />
        <Route path="/admin/tokens" element={<ProtectedRoute roles={["admin"]}><AdminTokens /></ProtectedRoute>} />
        <Route path="/admin/reports" element={<ProtectedRoute roles={["admin"]}><AdminReports /></ProtectedRoute>} />

        <Route path="/notifications" element={<Notifications />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}


