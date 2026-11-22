import { useState } from "react";
import type { FormEvent } from "react";
import { api, ApiError } from "../../api/client";
import { Alert, Field, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import type { User } from "../../types";

export default function Profile() {
  const { user, setUser } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [course, setCourse] = useState(user?.student?.course ?? "");
  const [year, setYear] = useState(
    user?.student?.yearOfStudy ? String(user.student.yearOfStudy) : ""
  );

  const [pErrors, setPErrors] = useState<Record<string, string>>({});
  const [pYsg, setPYsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pBusy, setPBusy] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [wErrors, setWErrors] = useState<Record<string, string>>({});
  const [wYsg, setWYsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [wBusy, setWBusy] = useState(false);

  if (!user) return null;

  const initials = (user.fullName || "Admin")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  const roleLabel =
    user.role === "admin"
      ? "Administrator"
      : user.role === "staff"
        ? "College Staff"
        : "Student";

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPYsg(null);

    const v: Record<string, string> = {};

    if (fullName.trim().length < 2) {
      v.fullName = "Enter your full name";
    }

    if (phone && !/^[0-9+\-\s]{7,15}$/.test(phone.trim())) {
      v.phone = "Enter a valid phone number";
    }

    setPErrors(v);
    if (Object.keys(v).length) return;

    setPBusy(true);

    try {
      const body: Record<string, unknown> = {
        fullName: fullName.trim(),
        phone: phone.trim(),
      };

      if (user && user.role === "student") {
        body.course = course.trim();
        body.yearOfStudy = year ? Number(year) : null;
      }

      const r = await api<{ user: User }>("/auth/me", {
        method: "PATCH",
        body,
      });

      setUser(r.user);
      setPYsg({
        kind: "ok",
        text: "Your profile has been updated successfully.",
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setPYsg({ kind: "error", text: err.message });
        if (err.fieldErrors) setPErrors(err.fieldErrors);
      } else {
        setPYsg({
          kind: "error",
          text: "Something went wrong. Please try again.",
        });
      }
    } finally {
      setPBusy(false);
    }
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setWYsg(null);

    const v: Record<string, string> = {};

    if (!current) {
      v.currentPassword = "Enter your current password";
    }

    if (next.length < 8) {
      v.newPassword = "Use at least 8 characters";
    } else if (!/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) {
      v.newPassword = "Include a letter and a number";
    }

    setWErrors(v);
    if (Object.keys(v).length) return;

    setWBusy(true);

    try {
      await api<{ message: string }>("/auth/me/password", {
        method: "POST",
        body: {
          currentPassword: current,
          newPassword: next,
        },
      });

      setCurrent("");
      setNext("");
      setWYsg({
        kind: "ok",
        text: "Your password has been updated successfully.",
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setWYsg({ kind: "error", text: err.message });
        if (err.fieldErrors) setWErrors(err.fieldErrors);
      } else {
        setWYsg({
          kind: "error",
          text: "Something went wrong. Please try again.",
        });
      }
    } finally {
      setWBusy(false);
    }
  }

  return (
    <main className="admin-profile-page">
      <div className="admin-profile-heading">
        <div>
          <span className="admin-profile-eyebrow">ACCOUNT SETTINGS</span>
          <h1>My Profile</h1>
          <p>Manage your personal information and account security.</p>
        </div>
      </div>

      <section className="admin-profile-hero">
        <div className="admin-profile-avatar">{initials || "A"}</div>

        <div className="admin-profile-identity">
          <span className="admin-profile-welcome">ACCOUNT OVERVIEW</span>
          <h2>{user.fullName}</h2>
          <p>{user.email}</p>

          <div className="admin-profile-tags">
            <span className="admin-profile-role">{roleLabel}</span>
            <span className="admin-profile-college">
              {user.collegeName || "Meridian College of Technology"}
            </span>
          </div>
        </div>

        <div className="admin-profile-hero-mark">MYTURN</div>
      </section>

      <div className="admin-profile-content">
        <section className="admin-profile-card">
          <div className="admin-profile-card-heading">
            <div className="admin-profile-heading-icon">01</div>
            <div>
              <h2>Personal information</h2>
              <p>Keep your account details accurate and up to date.</p>
            </div>
          </div>

          <form className="form admin-profile-form" onSubmit={saveProfile} noValidate>
            {pYsg && <Alert kind={pYsg.kind}>{pYsg.text}</Alert>}

            <div className="admin-profile-section-label">ACCOUNT DETAILS</div>

            <div className="row2">
              <Field
                label="Email address"
                htmlFor="p-email"
                hint="Your registered email cannot be changed."
              >
                <input
                  id="p-email"
                  className="input"
                  value={user.email}
                  disabled
                />
              </Field>

              <Field label="College" htmlFor="p-college">
                <input
                  id="p-college"
                  className="input"
                  value={user.collegeName ?? ""}
                  disabled
                />
              </Field>
            </div>

            {user.student && (
              <Field
                label="Roll number"
                htmlFor="p-roll"
                hint="Contact your administrator to change this."
              >
                <input
                  id="p-roll"
                  className="input"
                  value={user.student.rollNumber}
                  disabled
                />
              </Field>
            )}

            <div className="admin-profile-section-label">PERSONAL DETAILS</div>

            <div className="row2">
              <Field label="Full name" htmlFor="p-name" error={pErrors.fullName}>
                <input
                  id="p-name"
                  className="input"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  aria-invalid={!!pErrors.fullName}
                />
              </Field>

              <Field label="Phone number" htmlFor="p-phone" error={pErrors.phone}>
                <input
                  id="p-phone"
                  className="input"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-invalid={!!pErrors.phone}
                  placeholder="Enter phone number"
                />
              </Field>
            </div>

            {user.student && (
              <div className="row2">
                <Field label="Course" htmlFor="p-course" error={pErrors.course}>
                  <input
                    id="p-course"
                    className="input"
                    value={course}
                    onChange={(e) => setCourse(e.target.value)}
                  />
                </Field>

                <Field
                  label="Year of study"
                  htmlFor="p-year"
                  error={pErrors.yearOfStudy}
                >
                  <select
                    id="p-year"
                    className="input"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  >
                    <option value="">Not set</option>
                    {[1, 2, 3, 4].map((y) => (
                      <option key={y} value={y}>
                        {["", "First Year", "Second Year", "Third Year", "Fourth Year"][y]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            )}

            <div className="admin-profile-actions">
              <button
                className="btn btn-primary"
                type="submit"
                disabled={pBusy}
              >
                {pBusy && <Spinner label="Saving" />}
                Save changes
              </button>
            </div>
          </form>
        </section>

        <section className="admin-profile-card admin-profile-security">
          <div className="admin-profile-card-heading">
            <div className="admin-profile-heading-icon admin-profile-security-icon">
              02
            </div>
            <div>
              <h2>Account security</h2>
              <p>Protect your account by keeping your password secure.</p>
            </div>
          </div>

          <div className="admin-profile-security-note">
  <span className="admin-profile-lock">✓</span>
  <div>
    <strong>Password protection</strong>
    <p>
      Use a strong password with at least 8 characters, including
      letters and numbers.
    </p>
  </div>
</div>

          <form
            className="form admin-profile-form"
            onSubmit={changePassword}
            noValidate
          >
            {wYsg && <Alert kind={wYsg.kind}>{wYsg.text}</Alert>}

            <Field
              label="Current password"
              htmlFor="w-current"
              error={wErrors.currentPassword}
            >
              <input
                id="w-current"
                className="input"
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                aria-invalid={!!wErrors.currentPassword}
                placeholder="Enter current password"
              />
            </Field>

            <Field
              label="New password"
              htmlFor="w-new"
              error={wErrors.newPassword}
              hint="At least 8 characters, with a letter and a number."
            >
              <input
                id="w-new"
                className="input"
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                aria-invalid={!!wErrors.newPassword}
                placeholder="Enter new password"
              />
            </Field>

            <div className="admin-profile-actions">
              <button
                className="btn btn-primary"
                type="submit"
                disabled={wBusy}
              >
                {wBusy && <Spinner label="Updating" />}
                Update password
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}



