import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock3,
  FileText,
  ShieldCheck,
  Ticket,
  Users,
  UserRoundCheck,
  UserRoundPlus,
  type LucideIcon,
} from "lucide-react";

import { Alert, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";

interface DashboardStats {
  activeStudents: number;
  activeStaff: number;
  activeDepartments: number;
  totalCounters: number;
  openCounters: number;
  todayTokens: number;
  waitingTokens: number;
  calledTokens: number;
  verifiedTokens: number;
  servingTokens: number;
  completedTokens: number;
}

interface StatCard {
  key: keyof DashboardStats;
  label: string;
  detail: string;
  icon: LucideIcon;
  tone: string;
}

const cards: StatCard[] = [
  {
    key: "activeStudents",
    label: "Active students",
    detail: "Registered student accounts",
    icon: Users,
    tone: "navy",
  },
  {
    key: "activeStaff",
    label: "Active staff",
    detail: "Active staff accounts",
    icon: UserRoundCheck,
    tone: "gold",
  },
  {
    key: "activeDepartments",
    label: "Departments",
    detail: "Currently active departments",
    icon: Building2,
    tone: "blue",
  },
  {
    key: "totalCounters",
    label: "Total counters",
    detail: "Across your departments",
    icon: Activity,
    tone: "purple",
  },
  {
    key: "todayTokens",
    label: "Today's bookings",
    detail: "All tokens booked today",
    icon: Ticket,
    tone: "gold",
  },
  {
    key: "waitingTokens",
    label: "Waiting",
    detail: "Students waiting in queues",
    icon: Clock3,
    tone: "orange",
  },
  {
    key: "calledTokens",
    label: "Awaiting verification",
    detail: "Students called to a counter",
    icon: ShieldCheck,
    tone: "blue",
  },
  {
    key: "verifiedTokens",
    label: "Verified",
    detail: "Student identities verified",
    icon: UserRoundCheck,
    tone: "green",
  },
  {
    key: "servingTokens",
    label: "In Progress",
    detail: "Services currently in progress",
    icon: Activity,
    tone: "purple",
  },
  {
    key: "completedTokens",
    label: "Completed",
    detail: "Tokens completed today",
    icon: CheckCircle2,
    tone: "green",
  },
];

const managementLinks = [
  {
    to: "/admin/departments",
    title: "Departments",
    description: "Manage college departments and their availability.",
    icon: Building2,
  },
  {
    to: "/admin/counters",
    title: "Counters & Staff",
    description: "Manage service counters and staff assignments.",
    icon: Users,
  },
  {
    to: "/admin/students",
    title: "Students",
    description: "View and manage student accounts.",
    icon: UserRoundPlus,
  },
  {
    to: "/admin/tokens",
    title: "Tokens",
    description: "Monitor and manage queue bookings.",
    icon: Ticket,
  },
  {
    to: "/admin/reports",
    title: "Reports",
    description: "Review queue activity and college reports.",
    icon: FileText,
  },
];

export default function AdminDashboard() {
  const { data, error, loading, reload } =
    useFetch<{ stats: DashboardStats }>("/admin/dashboard");

  useLiveRefresh(reload);

  if (loading) {
    return (
      <div className="admin-loading">
        <Spinner label="Loading dashboard" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="admin-dashboard">
        <div className="admin-page-heading">
          <div>
            <span className="admin-eyebrow">MERIDIAN COLLEGE OF TECHNOLOGY</span>
            
            <p>Overview of college accounts, departments and queue activity.</p>
          </div>
        </div>

        <div className="admin-error-panel">
          <Alert>{error || "Could not load dashboard statistics."}</Alert>
          <button className="btn btn-primary" onClick={reload}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const stats = data.stats;
  const availability = stats.totalCounters > 0
    ? Math.min(100, Math.max(0, (stats.openCounters / stats.totalCounters) * 100))
    : 0;

  return (
    <div className="admin-dashboard">
<section className="admin-welcome-banner">
        <div className="admin-welcome-content">
          <span className="admin-welcome-label">ADMINISTRATION OVERVIEW</span>
          <h2>Your college, at a glance.</h2>
          <p>
            Keep track of student activity, department operations and
            today's queue progress.
          </p>
        </div>

        <div className="admin-welcome-mark" aria-hidden="true">
          <Building2 size={76} strokeWidth={1.1} />
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-kicker">COLLEGE OVERVIEW</span>
            <h2>Key statistics</h2>
            <p>A live overview of your college portal.</p>
          </div>
        </div>

        <div className="admin-stat-grid">
          {cards.map((card) => {
            const Icon = card.icon;

            return (
              <article className="admin-stat-card" key={card.key}>
                <div className="admin-stat-top">
                  <span className={`admin-stat-icon ${card.tone}`}>
                    <Icon size={20} strokeWidth={2} />
                  </span>
                  <span className="admin-stat-indicator" />
                </div>

                <div className="admin-stat-value">
                  {stats[card.key].toLocaleString()}
                </div>

                <h3>{card.label}</h3>
                <p>{card.detail}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="admin-overview-grid">
        <article className="admin-availability-card">
          <div className="admin-card-heading">
            <div>
              <span className="admin-section-kicker">LIVE STATUS</span>
              <h2>Counter availability</h2>
            </div>
            <span className="admin-card-heading-icon">
              <Activity size={21} />
            </span>
          </div>

          <div className="admin-availability-numbers">
            <strong>{stats.openCounters.toLocaleString()}</strong>
            <span>
              of {stats.totalCounters.toLocaleString()} counters currently open
            </span>
          </div>

          <div
            className="admin-progress-track"
            role="progressbar"
            aria-label="Counter availability"
            aria-valuenow={Math.round(availability)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="admin-progress-fill"
              style={{ width: `${availability}%` }}
            />
          </div>

          <div className="admin-availability-footer">
            <span>
              <i className="admin-availability-dot" />
              Open counters
            </span>
            <strong>{Math.round(availability)}% available</strong>
          </div>
        </article>

        <article className="admin-queue-card">
          <div className="admin-card-heading">
            <div>
              <span className="admin-section-kicker">TODAY'S ACTIVITY</span>
              <h2>Queue progress</h2>
            </div>
            <span className="admin-card-heading-icon">
              <Ticket size={21} />
            </span>
          </div>

          <div className="admin-queue-total">
            <strong>{stats.todayTokens.toLocaleString()}</strong>
            <span>Tokens booked today</span>
          </div>

          <div className="admin-queue-breakdown">
            <div>
              <span className="queue-dot waiting" />
              <span>Waiting</span>
              <strong>{stats.waitingTokens.toLocaleString()}</strong>
            </div>
            <div>
              <span className="queue-dot verification" />
              <span>Awaiting verification</span>
              <strong>{stats.calledTokens.toLocaleString()}</strong>
            </div>
            <div>
              <span className="queue-dot progress" />
              <span>In Progress</span>
              <strong>{stats.servingTokens.toLocaleString()}</strong>
            </div>
            <div>
              <span className="queue-dot completed" />
              <span>Completed</span>
              <strong>{stats.completedTokens.toLocaleString()}</strong>
            </div>
          </div>
        </article>
      </section>

      <section className="admin-section admin-management-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-section-kicker">MANAGE YOUR PORTAL</span>
            <h2>Administration</h2>
            <p>Quick access to the main management sections.</p>
          </div>
        </div>

        <div className="admin-management-grid">
          {managementLinks.map((item) => {
            const Icon = item.icon;

            return (
              <Link
                to={item.to}
                className="admin-management-card"
                key={item.to}
              >
                <span className="admin-management-icon">
                  <Icon size={21} />
                </span>

                <span className="admin-management-copy">
                  <strong>{item.title}</strong>
                  <small>{item.description}</small>
                </span>

                <ArrowRight
                  className="admin-management-arrow"
                  size={19}
                />
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}




