import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login.jsx";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import MyApplications from "./pages/MyApplications";
import PlacementReports from "./pages/PlacementReports.jsx";
import AdminDashboard from "./pages/AdminDashboard";
import AdminOverview from "./pages/AdminOverview.jsx";
import StudentOverview from "./pages/StudentOverview.jsx";
import CreateCompany from "./pages/CreateCompany";
import AdminStudents from "./pages/AdminStudents.jsx";
import AdminAccounts from "./pages/AdminAccounts.jsx";
import AdminProfile from "./pages/AdminProfile";
import EditCompany from "./pages/EditCompany";
import CompleteProfile from "./pages/CompleteProfile";
import StudentViewCompany from "./pages/StudentViewCompany";
import AdminViewApplications from "./pages/AdminViewApplications";
import AdminCompanyRoles from "./pages/AdminCompanyRoles.jsx";
import Queries from "./pages/Queries.jsx";
import AdminStatus from "./pages/AdminStatus.jsx";
import PlacedStudents from "./pages/PlacedStudents.jsx";
import MyStatus from "./pages/MyStatus.jsx";
import AdminQueries from "./pages/AdminQueries.jsx";
import PlacementCalendar from "./pages/PlacementCalendar.jsx";
import Notifications from "./pages/Notifications.jsx";
import NotificationProvider from "./notifications/NotificationProvider.jsx";
import AuthProvider from "./auth/AuthProvider.jsx";
import RequireSession from "./auth/RequireSession.jsx";

export default function App() {
  return <BrowserRouter><AuthProvider><NotificationProvider><Routes>
    <Route path="/" element={<Login />} />
    <Route element={<RequireSession role="student" allowGuest />}>
      <Route path="/dashboard" element={<StudentOverview />} />
      <Route path="/drives" element={<Dashboard />} />
      <Route path="/applications" element={<MyApplications />} />
      <Route path="/student/company/:id" element={<StudentViewCompany />} />
    </Route>
    <Route element={<RequireSession role="student" />}>
      <Route path="/profile" element={<Profile />} />
      <Route path="/notifications" element={<Notifications />} />
      <Route path="/queries" element={<Queries />} />
      <Route path="/status" element={<MyStatus />} />
      <Route path="/calendar" element={<PlacementCalendar />} />
      <Route path="/placed" element={<PlacedStudents />} />
    </Route>
    <Route element={<RequireSession role="student" requireComplete={false} />}>
      <Route path="/complete-profile" element={<CompleteProfile />} />
    </Route>
    <Route element={<RequireSession role="admin" />}>
      <Route path="/admin" element={<AdminOverview />} />
      <Route path="/admin/companies" element={<AdminDashboard />} />
      <Route path="/admin/calendar" element={<PlacementCalendar />} />
      <Route path="/admin-profile" element={<AdminProfile />} />
    </Route>
    <Route element={<RequireSession role="admin" permission="reports.view" />}><Route path="/admin/reports" element={<PlacementReports />} /></Route>
    <Route element={<RequireSession role="admin" permission="queries.manage" />}><Route path="/admin/queries" element={<AdminQueries />} /></Route>
    <Route element={<RequireSession role="admin" permission="attendance.manage" />}><Route path="/admin/status" element={<AdminStatus />} /></Route>
    <Route element={<RequireSession role="admin" permission="updates.manage" />}><Route path="/admin/placed" element={<PlacedStudents />} /></Route>
    <Route element={<RequireSession role="super_admin" />}>
      <Route path="/admin/accounts" element={<AdminAccounts />} />
    </Route>
    <Route element={<RequireSession role="admin" permission="students.view" />}>
      <Route path="/admin/students" element={<AdminStudents />} />
    </Route>
    <Route element={<RequireSession role="admin" permission="companies.manage" />}>
      <Route path="/create-company" element={<CreateCompany />} />
      <Route path="/admin/edit-company/:id" element={<EditCompany />} />
    </Route>
    <Route element={<RequireSession role="admin" permission="applications.view" />}>
      <Route path="/admin/company/:id/roles" element={<AdminCompanyRoles />} />
      <Route path="/admin/company/:id/applications" element={<AdminViewApplications />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></NotificationProvider></AuthProvider></BrowserRouter>;
}
