import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Ticket, Bell, QrCode, Clock, LineChart, ShieldCheck, CheckCircle2,
  ArrowRight, Users, CalendarClock,  Menu, X, GraduationCap,
  ClipboardList, Wallet, FileText, HandCoins, BookOpen, Briefcase,
  LifeBuoy, MapPin, UserCog, LogIn, Cpu, Library, Dumbbell, Utensils,
  BedDouble, MonitorPlay, Wifi, Lightbulb, Award, HeartHandshake, HeartPulse,
} from "lucide-react";
import collegeCampus from "../../assets/college-campus.png";
import "./landing.css";
import { useAuth } from "../../context/AuthContext";
import { homePath } from "../../utils/roles";

const COLLEGE = {
  name: "Meridian College of Technology",
  short: "Meridian",
  city: "Mumbai",
};

const NAV_LINKS = [
  { href: "#about", label: "About" },
  { href: "#departments", label: "Departments" },
  { href: "#facilities", label: "Facilities" },
  { href: "#features", label: "Student Services" },
  { href: "#how", label: "How it works" },
];

const PILLARS = [
  {
    icon: Lightbulb,
    title: "Learning that builds",
    text: "A technology-first campus where classroom ideas turn into working projects.",
  },
  {
    icon: Award,
    title: "Career-ready graduates",
    text: "Placement and career support that starts early and stays with students.",
  },
  {
    icon: HeartHandshake,
    title: "Student-first services",
    text: "Every service desk is designed to answer quickly, fairly and respectfully.",
  },
];

const DEPARTMENTS = [
  { icon: ClipboardList, name: "Admissions & Enrolment", text: "Enquiries, document checks and enrolment formalities." },
  { icon: FileText, name: "Examination & Evaluation", text: "Hall tickets, results, revaluation and exam queries." },
  { icon: Wallet, name: "Accounts & Fees", text: "Fee payments, receipts and account clarifications." },
  { icon: GraduationCap, name: "Student Records & Certificates", text: "Transcripts, bonafide letters and certificate requests." },
  { icon: HandCoins, name: "Scholarships & Student Welfare", text: "Scholarship applications and welfare support." },
  { icon: BookOpen, name: "Library Services", text: "Memberships, dues and library assistance." },
  { icon: Briefcase, name: "Placement & Career Development", text: "Career guidance, drives and placement coordination." },
  { icon: LifeBuoy, name: "Student Support & Grievances", text: "Raise concerns and get help from the right office." },
];

const FACILITIES = [
  { icon: MonitorPlay, title: "Smart classrooms", text: "Modern lecture halls and seminar rooms equipped for blended learning." },
  { icon: Cpu, title: "Computing & innovation labs", text: "Hands-on labs where students prototype, code and experiment." },
  { icon: Library, title: "Central library", text: "Print collections, digital resources and quiet study spaces." },
  { icon: Wifi, title: "Connected campus", text: "Campus-wide connectivity to keep learning and services within reach." },
  { icon: Dumbbell, title: "Sports & fitness", text: "Grounds and indoor facilities for teams, clubs and everyday fitness." },
  { icon: Utensils, title: "Cafeteria & commons", text: "Comfortable spaces to eat, meet and unwind between classes." },
  { icon: BedDouble, title: "Hostel accommodation", text: "Safe, supervised residences for students living away from home." },
  { icon: HeartPulse, title: "Health & wellbeing", text: "First-aid support and counselling to help students stay well." },
];

const FEATURES = [
  { icon: Ticket, title: "Digital tokens", text: "Book a unique token for any department in seconds, without standing in a line." },
  { icon: Clock, title: "Live queue and wait time", text: "See your position and an estimated wait that updates as the queue moves." },
  { icon: Bell, title: "Smart notifications", text: "Get alerted when your turn is near, when you are called, or when a token changes." },
  { icon: QrCode, title: "QR verification", text: "Staff scan your token to verify it instantly. No paper slips, no disputes." },
  { icon: CalendarClock, title: "Appointments and priority", text: "Schedule visits ahead of time and give priority access where it is needed." },
  { icon: LineChart, title: "Queue analytics", text: "Department-wise load, peak hours and feedback to help plan staffing." },
];

const STEPS = [
  { title: "Sign in", text: "Use your Meridian student or staff account to get started." },
  { title: "Pick a department", text: "See which counters are open and how busy each department is." },
  { title: "Book a token", text: "Receive a unique token with a QR code and a downloadable receipt." },
  { title: "Get called", text: "Track your position live and arrive when your turn is near." },
];

const BENEFITS = [
  {
    icon: Users,
    title: "For students",
    points: [
      "Spend time on campus, not in a corridor",
      "Know your wait before you leave your hostel",
      "Keep booking history, receipts and documents in one place",
    ],
  },
  {
    icon: ShieldCheck,
    title: "For college staff and administration",
    points: [
      "Fair, auditable queues with full activity logs",
      "Staff see exactly who is next and who did not show up",
      "Peak-hour and feedback data to plan counters and staffing",
    ],
  },
];

function CollegeMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      role="img"
      aria-label={`${COLLEGE.name} emblem`}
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
  );
}

function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <Link to="/" className={`brand${footer ? " brand-footer" : ""}`} aria-label={`${COLLEGE.name} home`}>
      <CollegeMark size={footer ? 46 : 44} />
      <span className="brand-text">
        <span className="brand-name">{COLLEGE.name}</span>
        <span className="brand-sub">
          <MapPin size={11} aria-hidden /> {COLLEGE.city} &middot; Queue Portal
        </span>
      </span>
    </Link>
  );
}

export default function Landing() {
  const { user, loading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const signedIn = !loading && !!user;

  return (
    <div className="lp">
      <div className="topbar">
        <div className="container topbar-inner">
          <span className="topbar-loc">
            <MapPin size={13} aria-hidden /> {COLLEGE.name}, {COLLEGE.city}
          </span>
          <span className="topbar-note">Student Portal | Staff Portal</span>
        </div>
      </div>

      <header className="nav">
        <div className="container nav-inner">
          <Brand />

          <button
            type="button"
            className="nav-toggle"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="nav-panel"
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>

          <div
            id="nav-panel"
            className={`nav-panel${menuOpen ? " open" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            <nav className="nav-links" aria-label="Primary">
              {NAV_LINKS.map((l) => (
                <a key={l.href} href={l.href}>{l.label}</a>
              ))}
            </nav>

            <div className="nav-actions">
              {!loading && (user ? (
                <>
                  <Link to={homePath(user.role)} className="btn btn-primary">
                    Go to Dashboard
                  </Link>
                  <button type="button" className="btn btn-ghost" onClick={logout}>
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" className="btn btn-ghost">
                    <UserCog size={16} aria-hidden />
                    Staff Login
                  </Link>
                  <Link to="/login" className="btn btn-primary">
                    <LogIn size={16} aria-hidden />
                    Student Login
                  </Link>
                </>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
  <img
    className="hero-photo"
    src={collegeCampus}
    alt="Meridian College of Technology campus"
  />

  <div className="container hero-grid">
    <div className="hero-copy">
      <span className="eyebrow">
        <GraduationCap size={16} aria-hidden />
        {COLLEGE.name} &middot; {COLLEGE.city}
      </span>

      <h1>
        Welcome to <span>Meridian College of Technology</span>
      </h1>

      <p className="lead">
        Access college services, manage your requests and book your
        queue token through MyTurn, the digital student services portal.
      </p>

      <div className="hero-cta">
        {!loading && (user ? (
          <Link to={homePath(user.role)} className="btn btn-primary btn-lg">
            Continue to Dashboard
            <ArrowRight size={18} aria-hidden />
          </Link>
        ) : (
          <Link to="/register" className="btn btn-primary btn-lg">
            Get Started
            <ArrowRight size={18} aria-hidden />
          </Link>
        ))}
      </div>

      {!signedIn && !loading && (
        <p className="hero-register">
          New student? <Link to="/register">Create your account</Link>
        </p>
      )}

      <p className="hero-portal-label">
        MYTURN &nbsp; | &nbsp; DIGITAL QUEUE MANAGEMENT PORTAL
      </p>
    </div>
  </div>
</section>

        <section className="block" id="about">
          <div className="container about-grid">
            <div className="about-copy">
              <span className="section-kicker">About the college</span>
              <h2>A campus built around its students</h2>
              <p className="about-lead">
  {COLLEGE.name} brings together technical education, practical learning
  and a supportive campus community in the heart of {COLLEGE.city}.
  We believe that a strong college experience should help students grow
  academically, develop practical abilities and prepare for future opportunities.
</p>




              <ul className="pillars">
                {PILLARS.map(({ icon: Icon, title, text }) => (
                  <li key={title}>
                    <span className="pillar-ico"><Icon size={20} aria-hidden /></span>
                    <div>
                      <h3>{title}</h3>
                      <p>{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="about-details">
  <span className="about-details-kicker">STUDENT SERVICES</span>
  <h3>Support beyond the classroom</h3>
  <p>
    A student's college journey involves more than lectures and coursework.
    Admissions, examinations, fees, certificates and career-related enquiries
    are all part of campus life.
  </p>
  <p>
    MyTurn brings these services together in one organised platform. Students
    can find the right department, book a token and follow their turn with
    clear, timely updates.
  </p>
  <p>
    Students can check their token status and stay informed about the progress
    of their requests. This helps them plan their visits and reduces the
    uncertainty of waiting at different service counters.
  </p>
  <p>
    College staff can use a dedicated dashboard to manage queues, review
    student requests and update token progress. Staff can verify a student's
    identity before starting a service request.
  </p>
  
</div>
          </div>
        </section>

        <section className="block alt" id="departments">
          <div className="container">
            <div className="section-head">
              <span className="section-kicker">Departments</span>
              <h2>Every Meridian service desk, one queue system</h2>
              <p>Each department runs its own counters and its own live queue.</p>
            </div>

            <div className="dept-grid">
              {DEPARTMENTS.map(({ icon: Icon, name, text }) => (
                <Link
                  to={user ? homePath(user.role) : "/login"}
                  className="dept-card"
                  key={name}
                >
                  <span className="dept-ico">
                    <Icon size={22} aria-hidden />
                  </span>
                  <h3>{name}</h3>
                  <p>{text}</p>
                  <span className="dept-link">
                    Book a token <ArrowRight size={14} aria-hidden />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="block" id="facilities">
          <div className="container">
            <div className="section-head">
              <span className="section-kicker">Campus facilities</span>
              <h2>Spaces designed for learning and living</h2>
              <p>Everything a student needs, from the first lecture to the last study session.</p>
            </div>

            <div className="facility-grid">
              {FACILITIES.map(({ icon: Icon, title, text }, i) => (
                <article className="facility" key={title}>
                  <div className="facility-tile" aria-hidden>
                    <Icon size={34} />
                    <span className="facility-index">{String(i + 1).padStart(2, "0")}</span>
                  </div>
                  <div className="facility-body">
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="block alt" id="features">
          <div className="container">
            <div className="section-head">
              <span className="section-kicker">Student services</span>
              <h2>Everything a busy campus needs</h2>
              <p>One platform for Meridian students, counter staff and administrators.</p>
            </div>

            <div className="grid3">
              {FEATURES.map(({ icon: Icon, title, text }) => (
                <article className="card" key={title}>
                  <div className="ico">
                    <Icon size={20} aria-hidden />
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="block" id="how">
          <div className="container">
            <div className="section-head">
              <span className="section-kicker">How it works</span>
              <h2>From arrival to answered in four steps</h2>
              <p>Pick the department you need and the portal handles the rest.</p>
            </div>

            <ol className="steps">
              {STEPS.map((s, i) => (
                <li className="step" key={s.title}>
                  <span className="step-num" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="block alt" id="benefits">
          <div className="container">
            <div className="section-head">
              <span className="section-kicker">Benefits</span>
              <h2>Better for everyone on campus</h2>
            </div>

            <div className="split">
              {BENEFITS.map(({ icon: Icon, title, points }) => (
                <article className="card" key={title}>
                  <div className="ico">
                    <Icon size={20} aria-hidden />
                  </div>
                  <h3>{title}</h3>
                  <ul>
                    {points.map((p) => (
                      <li key={p}>
                        <CheckCircle2 size={18} aria-hidden />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="container cta-wrap">
          <div className="cta">
            <h2>Ready to skip the line?</h2>
            <p>Sign in with your Meridian account and book your first token today.</p>

            {signedIn && user ? (
              <Link to={homePath(user.role)} className="btn btn-lg">
                Go to Dashboard
                <ArrowRight size={18} aria-hidden />
              </Link>
            ) : (
              <div className="cta-actions">

                <Link to="/login" className="btn btn-lg btn-outline-light">
                  Student Login
                </Link>
                <Link to="/login" className="btn btn-lg btn-outline-light">
                  Staff Login
                </Link>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="container">
          <div className="footer-main">
            <div className="footer-brand">
              <Brand footer />
              <p>
                The official queue management portal of {COLLEGE.name},{" "}
                {COLLEGE.city}. Book tokens, track queues and get served
                faster across every campus service desk.
              </p>
            </div>

            <div className="footer-column">
              <h3>Explore</h3>
              <a href="#about">About the college</a>
              <a href="#departments">Departments</a>
              <a href="#facilities">Campus facilities</a>
              <a href="#features">Student services</a>
              <a href="#how">How it works</a>
              <a href="#benefits">Benefits</a>
            </div>

            <div className="footer-column">
              <h3>Access</h3>
              <Link to="/login">Student Login</Link>
              <Link to="/login">Staff Login</Link>
              <Link to="/register">Student registration</Link>
            </div>

            <div className="footer-column">
              <h3>Campus</h3>
              <span>{COLLEGE.name}</span>
              <span>{COLLEGE.city}, Maharashtra</span>
              <span>Queue Portal</span>
            </div>
          </div>

          <div className="footer-bottom">
            <p>&copy; {new Date().getFullYear()} {COLLEGE.name}. All rights reserved.</p>
            
          </div>
        </div>
      </footer>
    </div>
  );
}

