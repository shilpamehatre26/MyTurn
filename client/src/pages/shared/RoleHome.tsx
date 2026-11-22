import { CalendarPlus, ClipboardList, Bell, ArrowRight} from "lucide-react";
import { useEffect, useState } from "react";

import { Link } from "react-router-dom";
import { Spinner } from "../../components/ui";
import { useLiveRefresh } from "../../hooks/useLiveRefresh";
import { TokenCard } from "../../components/TokenCard";
import { useAuth } from "../../context/AuthContext";
import { useFetch } from "../../hooks/useFetch";
import type { MyTokens } from "../../types/tokens";

function StudentActive() {
  const { data, loading, reload } = useFetch<MyTokens>("/tokens/mine");
  useLiveRefresh(reload);

  const active = data?.active ?? [];

  return (
    <section className="student-active-section">
      <div className="student-section-heading">
        <div>
          <span className="student-eyebrow">QUEUE OVERVIEW</span>
          <h2>My active tokens</h2>
          <p>Keep track of your current queue bookings.</p>
        </div>

        <Link to="/student/tokens" className="student-text-link">
          View all tokens <ArrowRight size={16} />
        </Link>
      </div>

      {loading ? (
        <div className="student-loading">
          <Spinner />
          <span>Loading your tokens...</span>
        </div>
      ) : active.length === 0 ? (
        <div className="student-empty-state">
          <div className="student-empty-icon">+</div>
          <h3>No active tokens yet</h3>
          <p>Book a token to reserve your place in a college queue.</p>
          <Link
            to="/student/departments"
            className="student-primary-button"
          >
            Book your first token
          </Link>
        </div>
      ) : (
        <div className="student-token-list">
          {active.map((token) => (
            <TokenCard key={token.id} t={token} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function RoleHome() {
  const { user } = useAuth();
  const [isNewRegistration] = useState(
    () => sessionStorage.getItem("myturn_new_registration") === "1"
  );

  useEffect(() => {
    if (isNewRegistration) {
      sessionStorage.removeItem("myturn_new_registration");
    }
  }, [isNewRegistration]);

  if (!user) return null;

  const firstName =
    user.fullName.trim().split(/\s+/)[0] || "Student";

  const facts: [string, string][] = [
    ["College", user.collegeName ?? "Not assigned"],
    ["Roll number", user.student?.rollNumber ?? "Not assigned"],
    ["Course", user.student?.course ?? "Not set"],
    [
      "Current Academic Year",
      user.student?.yearOfStudy
        ? (["", "First Year", "Second Year", "Third Year", "Fourth Year"][Number(user.student.yearOfStudy)] ?? `Year ${user.student.yearOfStudy}`)
        : "Not set",
    ],
  ];

  return (
    <main className="student-dashboard">
      {/* Student welcome banner */}
      <section className="student-welcome-banner">
        <div className="student-welcome-content">
          <span className="student-eyebrow student-welcome-eyebrow">
            MYTURN ï¿½ STUDENT PORTAL
          </span>

          <span className="student-college-name">
            {user.collegeName || "YOUR COLLEGE"}
          </span>

          <h1>
            {isNewRegistration
              ? `Welcome, ${firstName}!`
              : `Welcome back, ${firstName}!`}
          </h1>

          <p>
            Your college services, queue bookings and updates ï¿½
            all in one place. Book your token and make your
            campus visits simpler.
          </p>

          <div className="student-welcome-actions">
            <Link
              to="/student/departments"
              className="student-gold-button"
            >
              + Book a token
            </Link>

            <Link
              to="/student/tokens"
              className="student-outline-button"
            >
              My tokens
            </Link>
          </div>
        </div>

        <div
          className="student-welcome-decoration"
          aria-hidden="true"
        >
          <div className="student-decoration-circle student-circle-one" />
          <div className="student-decoration-circle student-circle-two" />

          <div className="student-decoration-card">
            <span>MYTURN</span>
            <strong>Your campus. Your time.</strong>
            <small>
              Smarter queues. Better college experiences.
            </small>
          </div>
        </div>
      </section>

      {/* Quick actions */}
      <section className="student-quick-actions">
        <Link
          to="/student/departments"
          className="student-action-card"
        >
          <div className="student-action-icon student-action-gold">
            <CalendarPlus size={24} strokeWidth={2} />
          </div>
          <div>
            <h3>Book a token</h3>
            <p>
              Choose a department and reserve your queue position.
            </p>
          </div>
          <span className="student-action-arrow"><ArrowRight size={18} /></span>
        </Link>

        <Link
          to="/student/tokens"
          className="student-action-card"
        >
          <div className="student-action-icon student-action-blue">
            <ClipboardList size={24} strokeWidth={2} />
          </div>
          <div>
            <h3>My tokens</h3>
            <p>
              View your bookings and check their current status.
            </p>
          </div>
          <span className="student-action-arrow"><ArrowRight size={18} /></span>
        </Link>

        <Link
          to="/notifications"
          className="student-action-card"
        >
          <div className="student-action-icon student-action-green">
            <Bell size={24} strokeWidth={2} />
          </div>
          <div>
            <h3>Notifications</h3>
            <p>
              Stay informed about your queue and booking updates.
            </p>
          </div>
          <span className="student-action-arrow"><ArrowRight size={18} /></span>
        </Link>
      </section>

      {/* Active tokens */}
      <StudentActive />

      {/* Student information */}
      <section className="student-information-card">
        <div className="student-section-heading">
          <div>
            <span className="student-eyebrow">YOUR ACCOUNT</span>
            <h2>Student information</h2>
            <p>
              Your registered college and academic details.
            </p>
          </div>

          <Link to="/profile" className="student-edit-link">
            Edit profile <ArrowRight size={16} />
          </Link>
        </div>

        <div className="student-information-grid">
          {facts.map(([label, value]) => (
            <div
              className="student-information-item"
              key={label}
            >
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}







