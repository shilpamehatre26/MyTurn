import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  History,
  Activity,
  FileText,
  Building2,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  Ticket,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "../context/AuthContext";
import type { Role } from "../types";
import "../styles/catalog.css";
import { NotificationBell } from "../components/NotificationBell";
import { StaffDepartmentProvider } from "../context/StaffDepartmentContext";
interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}

const NAV: Record<Role, NavItem[]> = {
  student: [
    { to: "/", label: "Home", icon: House, end: true },
    { to: "/student", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/student/departments", label: "Departments", icon: Building2 },
    { to: "/student/live-queue", label: "Live Queue", icon: Users },
    { to: "/student/tokens", label: "My Tokens", icon: Ticket },
    { to: "/profile", label: "My Profile", icon: UserRound },
  ],

  staff: [
    { to: "/staff", label: "Dashboard", icon: LayoutDashboard, end: true },
    { to: "/staff/counters", label: "My Counters", icon: Activity },
    { to: "/staff/history", label: "Queue History", icon: History },
    { to: "/profile", label: "My Profile", icon: UserRound },
  ],

  admin: [
    { to: "/admin", label: "Admin Dashboard", icon: LayoutDashboard, end: true },
    { to: "/admin/departments", label: "Departments", icon: Building2 },
    { to: "/admin/counters", label: "Counters & Staff", icon: Users },
    { to: "/admin/students", label: "Students", icon: Users },
    { to: "/admin/tokens", label: "Tokens", icon: Ticket },
    { to: "/admin/reports", label: "Reports", icon: FileText },
    { to: "/profile", label: "My Profile", icon: UserRound },
  ],
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;

  const isAdmin = user.role === "admin";

  const signOut = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <div className={`dashboard-shell${isAdmin ? " dashboard-shell-admin" : ""}${user.role === "student" ? " dashboard-shell-student" : ""}${user.role === "staff" ? " dashboard-shell-staff" : ""}`}>
      <header className="dashboard-topbar">
        <div className="dashboard-brand">
          <svg
            width={40}
            height={40}
            viewBox="0 0 48 48"
            role="img"
            aria-label="Meridian College of Technology emblem"
            className="crest"
          >
            <path
              d="M24 3 42 9v14c0 11-7.6 18.4-18 22C13.6 41.4 6 34 6 23V9z"
              fill="#0F2747"
            />
            <path
              d="M24 3 42 9v14c0 11-7.6 18.4-18 22C13.6 41.4 6 34 6 23V9z"
              fill="none"
              stroke="#C8962E"
              strokeWidth="2"
            />
            <path
              d="M14 32V16l10 11 10-11v16"
              fill="none"
              stroke="#fff"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="24" cy="12" r="2" fill="#C8962E" />
          </svg>

          <span className="dashboard-brand-copy">
            <strong className="dashboard-college-name">Meridian College of Technology</strong>
            <small className="dashboard-college-sub">MUMBAI · QUEUE PORTAL</small>
          </span>
        </div>

        <button
          type="button"
          className="dashboard-menu-toggle"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={22} /> : <Menu size={22} />}
        </button>

        <div className="dashboard-top-user">
          <NotificationBell />
          <span className="dashboard-user-name">{user.fullName}</span>
          <span className="role-badge">{user.role}</span>
        </div>
      </header>

      {menuOpen && (
        <button
          type="button"
          className="dashboard-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}

      <div className="dashboard-body">
        <aside className={`dashboard-sidebar ${menuOpen ? "is-open" : ""}`}>
          <div className="dashboard-sidebar-heading">
            {isAdmin
              ? "ADMINISTRATION"
              : user.role === "staff"
                ? "STAFF MENU"
                : "STUDENT MENU"}
          </div>

          <nav className="dashboard-sidebar-nav" aria-label="Main navigation">
            {NAV[user.role].map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) =>
                    `dashboard-nav-link${isActive ? " active" : ""}`
                  }
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="dashboard-sidebar-bottom">
            <div className="dashboard-account">
              <div className="dashboard-avatar">
                {user.fullName?.charAt(0)?.toUpperCase() || "U"}
              </div>

              <div className="dashboard-account-info">
                <strong>{user.fullName}</strong>
                <span>{user.role}</span>
              </div>
            </div>

            <button
              type="button"
              className="dashboard-logout"
              onClick={signOut}
            >
              <LogOut size={18} />
              <span>Sign out</span>
            </button>
          </div>
        </aside>

        <main className="dashboard-main">
          {user.role === "staff" ? (
            <StaffDepartmentProvider>
              <Outlet />
            </StaffDepartmentProvider>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}






