
import { useEffect, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  UserRound,
  Check,
} from "lucide-react";

import { api, ApiError, tokenStore } from "../../api/client";
import { Alert, Field, Spinner } from "../../components/ui";
import { useAuth } from "../../context/AuthContext";
import { PG_COURSES, UG_COURSES, findCourse } from "../../data/courses";
import type { College } from "../../types";
import { homePath } from "../../utils/roles";
import "./register.css";

const EMPTY = {
  collegeId: "",
  fullName: "",
  rollNumber: "",
  email: "",
  phone: "",
  course: "",
  yearOfStudy: "",
  password: "",
  confirmPassword: "",
};

type FormKey = keyof typeof EMPTY;
type FormErrors = Partial<Record<string, string>>;

const FIELD_ORDER: FormKey[] = [
  "collegeId",
  "fullName",
  "rollNumber",
  "email",
  "phone",
  "course",
  "yearOfStudy",
  "password",
  "confirmPassword",
];

const EMAIL_RE = /^\S+@\S+\.\S+$/;

export default function Register() {
  const { setUser } = useAuth();
  const navigate = useNavigate();

  const [colleges, setColleges] = useState<College[]>([]);
  const [loadingColleges, setLoadingColleges] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [collegeSearch, setCollegeSearch] = useState("");
  const [collegeOpen, setCollegeOpen] = useState(false);

  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [otpMessage, setOtpMessage] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (resendSeconds <= 0) return;

    const timer = window.setTimeout(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadColleges() {
      try {
        const response = await api<{ colleges: College[] }>("/colleges");

        if (!response || !Array.isArray(response.colleges)) {
          throw new Error(
            "Invalid response received while loading colleges."
          );
        }

        if (cancelled) return;

        setColleges(response.colleges);
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load colleges. Please try again."
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingColleges(false);
        }
      }
    }

    loadColleges();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCollege = colleges.find(
    (college) => college.id === form.collegeId
  );

  const selectedCourse = findCourse(form.course);

  const filteredColleges = colleges.filter((college) =>
    college.name
      .toLowerCase()
      .includes(collegeSearch.trim().toLowerCase())
  );

  function clearError(key: string) {
    setErrors((current) => {
      if (!current[key]) return current;

      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  const set =
    (key: FormKey) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const value = event.target.value;

      setForm((current) => ({
        ...current,
        [key]: value,
      }));
      if (otpSent) {
        setOtpSent(false);
        setOtp("");
        setOtpMessage("");
      }
      clearError(key);
    };

  function handleCollegeSearch(value: string) {
    if (otpSent) {
      setOtpSent(false);
      setOtp("");
      setOtpMessage("");
    }

    setCollegeSearch(value);
    setCollegeOpen(true);

    setForm((current) => ({
      ...current,
      collegeId: "",
    }));

    clearError("collegeId");
  }

  function selectCollege(college: College) {
    if (otpSent) {
      setOtpSent(false);
      setOtp("");
      setOtpMessage("");
    }

    setForm((current) => ({
      ...current,
      collegeId: college.id,
    }));

    setCollegeSearch(college.name);
    setCollegeOpen(false);

    clearError("collegeId");
  }

  function onCourseChange(event: ChangeEvent<HTMLSelectElement>) {
    if (otpSent) {
      setOtpSent(false);
      setOtp("");
      setOtpMessage("");
    }

    const value = event.target.value;

    setForm((current) => ({
      ...current,
      course: value,
      yearOfStudy: "",
    }));

    clearError("course");
    clearError("yearOfStudy");
  }

  function validate(): FormErrors {
    const found: FormErrors = {};

    const fullName = form.fullName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const roll = form.rollNumber.trim();

    if (!form.collegeId) {
      found.collegeId = "Select your college";
    }

    if (fullName.length < 2) {
      found.fullName = "Enter your full name";
    } else if (fullName.length > 100) {
      found.fullName = "Use at most 100 characters";
    }

    if (!roll) {
      found.rollNumber = "Enter your roll number";
    } else if (roll.length > 30) {
      found.rollNumber = "Use at most 30 characters";
    }

    if (!email) {
      found.email = "Enter your email address";
    } else if (!EMAIL_RE.test(email) || email.length > 254) {
      found.email = "Enter a valid email address";
    }

    const normalizedPhone = phone.replace(/[\s()-]/g, "");
    const indianPhone = normalizedPhone.startsWith("+91")
      ? normalizedPhone
      : normalizedPhone.length === 10
        ? `+91${normalizedPhone}`
        : normalizedPhone;

    if (!phone) {
      found.phone = "Enter your mobile number";
    } else if (!/^\+91[6-9]\d{9}$/.test(indianPhone)) {
      found.phone = "Enter a valid 10-digit Indian mobile number";
    }

    if (!form.course) {
      found.course = "Select your course";
    }

    if (!form.yearOfStudy) {
      found.yearOfStudy = selectedCourse
        ? `Select your ${selectedCourse.termLabel.toLowerCase()}`
        : "Select your course first";
    } else if (
      selectedCourse &&
      (Number(form.yearOfStudy) < 1 ||
        Number(form.yearOfStudy) > selectedCourse.terms.length)
    ) {
      found.yearOfStudy = `Select your ${selectedCourse.termLabel.toLowerCase()}`;
    }

    if (form.password.length < 8) {
      found.password = "Use at least 8 characters";
    } else if (form.password.length > 72) {
      found.password = "Use at most 72 characters";
    } else if (
      !/[A-Za-z]/.test(form.password) ||
      !/[0-9]/.test(form.password)
    ) {
      found.password = "Include a letter and a number";
    }

    if (!form.confirmPassword) {
      found.confirmPassword = "Confirm your password";
    } else if (form.confirmPassword !== form.password) {
      found.confirmPassword = "Passwords do not match";
    }

    return found;
  }

  function focusFirstError(found: FormErrors) {
    const first = FIELD_ORDER.find((key) => found[key]);

    if (first) {
      document.getElementById(first)?.focus();
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setFormError("");

    if (!otpSent) {
      const found = validate();
      setErrors(found);

      if (Object.keys(found).length > 0) {
        focusFirstError(found);
        return;
      }
    } else if (!/^\d{6}$/.test(otp)) {
      setFormError(
        "Enter the 6-digit verification code sent to your email address."
      );
      return;
    }

    setBusy(true);

    try {
      const phoneDigits = form.phone.replace(/\D/g, "");
      const phone = form.phone.trim().startsWith("+")
        ? `+${phoneDigits}`
        : `+91${phoneDigits}`;

      if (!otpSent) {
        const response = await api<{
          message: string;
          expiresInSeconds: number;
        }>("/auth/register/request-otp", {
          method: "POST",
          body: {
            collegeId: form.collegeId,
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            password: form.password,
            rollNumber: form.rollNumber.trim(),
            phone,
            course: form.course,
            yearOfStudy: Number(form.yearOfStudy),
          },
        });

        setOtpSent(true);
        setOtpMessage(response.message);
        setResendSeconds(60);
      } else {
        const response = await api<{
          token: string;
          user: import("../../types").User;
        }>("/auth/register/verify-otp", {
          method: "POST",
          body: {
            phone,
            otp,
          },
        });

        tokenStore.set(response.token);
        sessionStorage.setItem("myturn_new_registration", "1");
        setUser(response.user);
        navigate(homePath(response.user.role), { replace: true });
      }
    } catch (error) {
      if (error instanceof ApiError) {
        const serverErrors: FormErrors = {
          ...(error.fieldErrors ?? {}),
        };

        setErrors(serverErrors);
        setFormError(error.message);

        if (Object.keys(serverErrors).length) {
          focusFirstError(serverErrors);
        }
      } else {
        setFormError(
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again."
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendOtp() {
    if (busy || resendSeconds > 0 || !otpSent) return;

    setBusy(true);
    setFormError("");

    try {
      const phoneDigits = form.phone.replace(/\D/g, "");
      const phone = form.phone.trim().startsWith("+")
        ? `+${phoneDigits}`
        : `+91${phoneDigits}`;

      const response = await api<{ message: string; expiresInSeconds: number }>(
        "/auth/register/request-otp",
        {
          method: "POST",
          body: {
            collegeId: form.collegeId,
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            password: form.password,
            rollNumber: form.rollNumber.trim(),
            phone,
            course: form.course,
            yearOfStudy: Number(form.yearOfStudy),
          },
        }
      );

      setOtp("");
      setOtpMessage(response.message);
      setResendSeconds(60);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Could not resend the verification code."
      );
    } finally {
      setBusy(false);
    }
  }

  const pw = form.password;

  const rules = [
    { label: "At least 8 characters", ok: pw.length >= 8 },
    { label: "A letter", ok: /[A-Za-z]/.test(pw) },
    { label: "A number", ok: /[0-9]/.test(pw) },
  ];

  return (
    <div className="auth-page register-page">
      <div className="reg-layout">
        <aside className="reg-brand-panel">
          <Link
            to="/"
            className="login-college-brand"
            aria-label="Meridian College of Technology home"
          >
            <svg
              width={44}
              height={44}
              viewBox="0 0 48 48"
              role="img"
              aria-label="Meridian College of Technology emblem"
              className="crest"
            >
              <path
                d="M24 3 42 9v14c0 11-7.6 18.4-18 22C13.6 41.4 6 34 6 23V9z"
                fill="var(--lp-navy)"
              />
              <path
                d="M24 3 42 9v14c0 11-7.6 18.4-18 22C13.6 41.4 6 34 6 23V9z"
                fill="none"
                stroke="var(--lp-gold)"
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
              <circle cx="24" cy="12" r="2" fill="var(--lp-gold)" />
            </svg>

            <span className="login-college-name">
              <strong>Meridian College of Technology</strong>
              <span>Mumbai · Queue Portal</span>
            </span>
          </Link>

          <div className="reg-brand-copy">
            <span className="reg-brand-eyebrow">
              WELCOME TO MERIDIAN
            </span>

            <h2>A smarter way to access college services.</h2>

            <p>
              MyTurn provides a streamlined platform to access institutional
              services, schedule visits, manage queue tokens and receive
              real-time updates — all in one place.
            </p>
          </div>

          <div className="reg-brand-footer">
            <span className="reg-brand-dot" />
            MERIDIAN COLLEGE OF TECHNOLOGY
          </div>
        </aside>

        <div className="auth-card auth-card-wide reg">
          <Link to="/login" className="auth-back-link">
            Back to Sign in
          </Link>

          <h1>Create your student account</h1>

          <p className="auth-sub">
            Book tokens and track queues across your college.
          </p>

          {loadingColleges ? (
            <div className="page-center">
              <Spinner label="Loading colleges" />
            </div>
          ) : loadError ? (
            <Alert>{loadError}</Alert>
          ) : colleges.length === 0 ? (
            <div className="empty">
              No colleges are available yet. Ask your administrator to
              set one up.
            </div>
          ) : (
            <form
              className="form reg-form"
              onSubmit={onSubmit}
              noValidate
            >
              {formError && <Alert>{formError}</Alert>}

              <section
                className="reg-section"
                aria-labelledby="reg-college-h"
              >
                <h2
                  id="reg-college-h"
                  className="reg-section-title"
                >
                  <GraduationCap size={16} aria-hidden />
                  College
                </h2>

                <Field
                  label="College"
                  htmlFor="collegeId"
                  error={errors.collegeId}
                >
                  <div className="college-search-wrap">
                    <input
                      id="collegeId"
                      type="text"
                      className="input college-search-input"
                      placeholder="Search your college..."
                      autoComplete="off"
                      value={collegeSearch}
                      onChange={(event) =>
                        handleCollegeSearch(event.target.value)
                      }
                      onFocus={() => setCollegeOpen(true)}
                      onBlur={() => setCollegeOpen(false)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setCollegeOpen(false);
                        }
                      }}
                      role="combobox"
                      aria-expanded={collegeOpen}
                      aria-controls="college-search-results"
                      aria-autocomplete="list"
                      aria-invalid={!!errors.collegeId}
                    />

                    {collegeOpen && (
                      <div
                        id="college-search-results"
                        className="college-search-results"
                        role="listbox"
                      >
                        {filteredColleges.length > 0 ? (
                          filteredColleges.map((college) => (
                            <button
                              key={college.id}
                              type="button"
                              className={`college-search-option ${
                                form.collegeId === college.id
                                  ? "selected"
                                  : ""
                              }`}
                              role="option"
                              aria-selected={
                                form.collegeId === college.id
                              }
                              onMouseDown={(event) =>
                                event.preventDefault()
                              }
                              onClick={() => selectCollege(college)}
                            >
                              <span>{college.name}</span>

                              {form.collegeId === college.id && (
                                <Check size={16} aria-hidden />
                              )}
                            </button>
                          ))
                        ) : (
                          <div className="college-search-empty">
                            No colleges found. Try another name.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Field>

                <div aria-live="polite">
                  {selectedCollege?.code && (
                    <p className="reg-college-code">
                      <span>MyTurn college code</span>
                      <strong>{selectedCollege.code}</strong>
                    </p>
                  )}
                </div>
              </section>

              <section
                className="reg-section"
                aria-labelledby="reg-personal-h"
              >
                <h2
                  id="reg-personal-h"
                  className="reg-section-title"
                >
                  <UserRound size={16} aria-hidden />
                  Personal details
                </h2>

                <div className="reg-grid">
                  <Field
                    label="Full name"
                    htmlFor="fullName"
                    error={errors.fullName}
                  >
                    <input
                      id="fullName"
                      className="input"
                      autoComplete="name"
                      maxLength={100}
                      value={form.fullName}
                      onChange={set("fullName")}
                      aria-invalid={!!errors.fullName}
                    />
                  </Field>

                  <Field
                    label="Roll number"
                    htmlFor="rollNumber"
                    error={errors.rollNumber}
                  >
                    <input
                      id="rollNumber"
                      className="input"
                      autoComplete="off"
                      maxLength={30}
                      value={form.rollNumber}
                      onChange={set("rollNumber")}
                      aria-invalid={!!errors.rollNumber}
                    />
                  </Field>

                  <Field
                    label="Email"
                    htmlFor="email"
                    error={errors.email}
                  >
                    <input
                      id="email"
                      className="input"
                      type="email"
                      autoComplete="email"
                      inputMode="email"
                      maxLength={254}
                      value={form.email}
                      onChange={set("email")}
                      aria-invalid={!!errors.email}
                    />
                  </Field>

                  <Field
                    label="Phone number"
                    htmlFor="phone"
                    error={errors.phone}
                  >
                    <input
                      id="phone"
                      className="input"
                      type="tel"
                      autoComplete="tel"
                      inputMode="tel"
                      maxLength={16}
                      placeholder="+91 98765 43210"
                      value={form.phone}
                      onChange={set("phone")}
                      aria-invalid={!!errors.phone}
                    />
                  </Field>
                </div>
              </section>

              <section
                className="reg-section"
                aria-labelledby="reg-academic-h"
              >
                <h2
                  id="reg-academic-h"
                  className="reg-section-title"
                >
                  <GraduationCap size={16} aria-hidden />
                  Academic details
                </h2>

                <div className="reg-grid">
                  <Field
                    label="Course"
                    htmlFor="course"
                    error={errors.course}
                  >
                    <select
                      id="course"
                      className="input"
                      value={form.course}
                      onChange={onCourseChange}
                      aria-invalid={!!errors.course}
                    >
                      <option value="">Select your course</option>

                      <optgroup label="Undergraduate (UG)">
                        {UG_COURSES.map((course) => (
                          <option
                            key={course.value}
                            value={course.value}
                          >
                            {course.label}
                          </option>
                        ))}
                      </optgroup>

                      <optgroup label="Postgraduate (PG)">
                        {PG_COURSES.map((course) => (
                          <option
                            key={course.value}
                            value={course.value}
                          >
                            {course.label}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </Field>

                  <Field
                    label={
                      selectedCourse
                        ? selectedCourse.termLabel
                        : "Academic year"
                    }
                    htmlFor="yearOfStudy"
                    error={errors.yearOfStudy}
                  >
                    <select
                      id="yearOfStudy"
                      className="input"
                      value={form.yearOfStudy}
                      onChange={set("yearOfStudy")}
                      disabled={!selectedCourse}
                      aria-invalid={!!errors.yearOfStudy}
                    >
                      <option value="">
                        {selectedCourse
                          ? `Select your ${selectedCourse.termLabel.toLowerCase()}`
                          : "Select a course first"}
                      </option>

                      {selectedCourse?.terms.map((label, index) => (
                        <option key={label} value={index + 1}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              </section>

              <section
                className="reg-section"
                aria-labelledby="reg-security-h"
              >
                <h2
                  id="reg-security-h"
                  className="reg-section-title"
                >
                  <Lock size={16} aria-hidden />
                  Password
                </h2>

                <div className="reg-grid">
                  <Field
                    label="Password"
                    htmlFor="password"
                    error={errors.password}
                  >
                    <div className="reg-pass">
                      <input
                        id="password"
                        className="input"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        maxLength={72}
                        value={form.password}
                        onChange={set("password")}
                        aria-invalid={!!errors.password}
                      />

                      <button
                        type="button"
                        className="reg-eye"
                        onClick={() =>
                          setShowPassword((value) => !value)
                        }
                        aria-label={
                          showPassword
                            ? "Hide password"
                            : "Show password"
                        }
                      >
                        {showPassword ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </Field>

                  <Field
                    label="Confirm password"
                    htmlFor="confirmPassword"
                    error={errors.confirmPassword}
                  >
                    <div className="reg-pass">
                      <input
                        id="confirmPassword"
                        className="input"
                        type={showConfirm ? "text" : "password"}
                        autoComplete="new-password"
                        maxLength={72}
                        value={form.confirmPassword}
                        onChange={set("confirmPassword")}
                        aria-invalid={!!errors.confirmPassword}
                      />

                      <button
                        type="button"
                        className="reg-eye"
                        onClick={() =>
                          setShowConfirm((value) => !value)
                        }
                        aria-label={
                          showConfirm
                            ? "Hide confirm password"
                            : "Show confirm password"
                        }
                      >
                        {showConfirm ? (
                          <EyeOff size={18} />
                        ) : (
                          <Eye size={18} />
                        )}
                      </button>
                    </div>
                  </Field>
                </div>

                <ul
                  className="reg-rules"
                  aria-label="Password requirements"
                >
                  {rules.map((rule) => (
                    <li
                      key={rule.label}
                      className={rule.ok ? "ok" : ""}
                    >
                      <Check size={14} aria-hidden />
                      {rule.label}
                    </li>
                  ))}
                </ul>
              </section>

              <section
                className="reg-section"
                aria-labelledby="reg-sms-h"
              >
                <h2 id="reg-sms-h" className="reg-section-title">
                  Email verification
                </h2>

                <p className="reg-sms-disclosure">
                  MyTurn sends a 6-digit verification code to your registered email
                  address. It expires after 5 minutes.
                </p>

                {otpMessage && (
                  <p className="reg-sms-status" role="status">
                    {otpMessage}
                  </p>
                )}

                {otpSent && (
                  <>
                    <Field
                      label="6-digit verification code"
                      htmlFor="registrationOtp"
                    >
                      <input
                        id="registrationOtp"
                        className="input"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(event) =>
                          setOtp(
                            event.target.value.replace(/\D/g, "").slice(0, 6)
                          )
                        }
                        placeholder="Enter verification code"
                      />
                    </Field>

                    <p className="reg-sms-disclosure">
                      The code expires in 5 minutes. You can request another
                      code after the 60-second resend interval.
                    </p>

                    <button
                      type="button"
                      className="reg-otp-reset"
                      onClick={resendOtp}
                      disabled={busy || resendSeconds > 0}
                    >
                      {resendSeconds > 0
                        ? `Resend code in ${resendSeconds}s`
                        : "Resend verification code"}
                    </button>

                    <button
                      type="button"
                      className="reg-otp-reset"
                      onClick={() => {
                        setOtpSent(false);
                        setOtp("");
                        setOtpMessage("");
                      }}
                      disabled={busy}
                    >
                      Change registration details
                    </button>
                  </>
                )}

                <p className="reg-sms-links">
                  <Link to="/privacy-policy">Privacy Policy</Link>{" "}
                  <Link to="/terms-of-service">Terms of Service</Link>
                </p>
              </section>

              <button
                className="btn btn-primary btn-lg"
                type="submit"
                disabled={busy}
              >
                {busy ? (
                  <Spinner
                    label={
                      otpSent ? "Verifying code" : "Sending verification code"
                    }
                  />
                ) : otpSent ? (
                  "Verify code & create account"
                ) : (
                  "Send verification code"
                )}
              </button>
            </form>
          )}

          <p className="auth-foot">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
