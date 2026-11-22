import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Mail, ShieldCheck, FileText, Info } from "lucide-react";
import "./public-info.css";

type PageKey = "about" | "contact" | "privacy" | "terms";

const pageContent: Record<PageKey, { eyebrow: string; title: string; intro: string }> = {
  about: {
    eyebrow: "About MyTurn",
    title: "A clearer way to manage college service queues.",
    intro: "MyTurn is a college queue management application concept that helps students request services digitally and helps authorised college teams coordinate queues.",
  },
  contact: {
    eyebrow: "Contact Us",
    title: "Need help with MyTurn?",
    intro: "For this demonstration, Meridian College of Technology is a fictional sample institution. Public support contact details have not yet been configured.",
  },
  privacy: {
    eyebrow: "Privacy Policy",
    title: "How MyTurn handles information.",
    intro: "This notice describes the categories of information handled by the current MyTurn application and why they are used. Review and update it before using the application with real student information.",
  },
  terms: {
    eyebrow: "Terms of Service",
    title: "Using the MyTurn demonstration.",
    intro: "These terms describe the intended use of this MyTurn demonstration. The application is a project demonstration and is not an official service of a real college.",
  },
};

function PageShell({ page, children }: { page: PageKey; children: ReactNode }) {
  const content = pageContent[page];
  return (
    <main className="public-info">
      <header className="pi-header">
        <Link to="/" className="pi-brand" aria-label="MyTurn home">
          <span className="pi-mark">M</span>
          <span><strong>MyTurn</strong><small>College Queue Management</small></span>
        </Link>
        <nav aria-label="Public navigation">
          <Link to="/">Home</Link>
          <Link to="/about">About</Link>
          <Link to="/contact">Contact</Link>
          <Link to="/login" className="pi-login">Sign in <ArrowRight size={15} /></Link>
        </nav>
      </header>

      <section className="pi-hero">
        <div className="pi-container">
          <span className="pi-eyebrow">{content.eyebrow}</span>
          <h1>{content.title}</h1>
          <p>{content.intro}</p>
        </div>
      </section>

      <article className="pi-container pi-content">
        {children}
        <div className="pi-back"><Link to="/"><ArrowLeft size={16} /> Back to MyTurn home</Link></div>
      </article>

      <footer className="pi-footer">
        <div className="pi-container">
          <span>© {new Date().getFullYear()} MyTurn · Project demonstration</span>
          <div>
            <Link to="/about">About</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/privacy-policy">Privacy Policy</Link>
            <Link to="/terms-of-service">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

export function PublicInfoPage({ page }: { page: PageKey }) {
  if (page === "about") {
    return (
      <PageShell page={page}>
        <section className="pi-panel">
          <h2>What is MyTurn?</h2>
          <p>MyTurn is designed to make college service queues easier to access and coordinate. Students can create an account, choose a configured department, book a queue token and check token updates. Authorised staff can manage their assigned queue activities, while administrators have tools to oversee configured departments and queue operations.</p>
        </section>
        <section className="pi-panel">
          <h2>Why it was created</h2>
          <p>Students can lose time waiting to ask questions or complete routine college-related requests. MyTurn explores how digital tokens and queue status updates can make those visits more organised and transparent.</p>
        </section>
        <section className="pi-panel">
          <h2>Who uses the platform?</h2>
          <div className="pi-cards">
            <div><h3>Students</h3><p>Register, select an available department, book tokens and follow queue updates.</p></div>
            <div><h3>College staff</h3><p>Access assigned staff tools, verify a student's token and update queue progress.</p></div>
            <div><h3>Administrators</h3><p>Manage configured departments, staff access and queue operations.</p></div>
          </div>
        </section>
        <aside className="pi-notice"><Info size={19} /><p><strong>Demonstration notice:</strong> Meridian College of Technology is a fictional sample institution created for demonstrating MyTurn. It is not a real college, and this website is not an official institutional portal.</p></aside>
      </PageShell>
    );
  }

  if (page === "contact") {
    return (
      <PageShell page={page}>
        <section className="pi-panel">
          <h2>Support for this demonstration</h2>
          <p>This project does not currently have a verified public support email address or a public contact-form endpoint configured. We have intentionally not displayed an invented email address or a form that cannot submit.</p>
          <div className="pi-contact-status"><Mail size={20} /><div><strong>Public support contact</strong><span>To be configured by the project owner before public launch.</span></div></div>
        </section>
        <section className="pi-panel">
          <h2>Account and queue assistance</h2>
          <p>If you are testing the application, use the account and queue features available in the demonstration. Do not submit real personal, academic or sensitive information. For a production college deployment, the college must publish a monitored support contact and confirm who handles student requests.</p>
        </section>
        <aside className="pi-notice"><Info size={19} /><p><strong>Before deployment:</strong> Replace this notice with a monitored support email address and, if required, a working contact form connected to a verified backend endpoint.</p></aside>
      </PageShell>
    );
  }

  if (page === "privacy") {
    return (
      <PageShell page={page}>
        <p className="pi-updated">Draft notice · Review before production use</p>
        <section className="pi-panel">
          <h2>1. Information the application handles</h2>
          <p>Depending on the features used, MyTurn may process account details such as a student's name, email address, phone number, roll number, course and year of study; login credentials; department and token selections; token status and queue activity; notifications; and feedback submitted for a completed visit.</p>
          <p>Passwords are stored as password hashes by the application rather than as readable password text. The application also records security and operational audit events, which can include the account involved, the action, related record identifiers and request IP address.</p>
        </section>
        <section className="pi-panel">
          <h2>2. Why information is used</h2>
          <ul>
            <li>Create and manage student accounts and authenticated sessions.</li>
            <li>Provide token booking, queue tracking and staff/admin workflows.</li>
            <li>Send in-app notifications and configured email notifications about account and queue events.</li>
            <li>Record relevant activity for operational oversight and audit purposes.</li>
            <li>Receive feedback about completed visits.</li>
          </ul>
        </section>
        <section className="pi-panel">
          <h2>3. Notifications and service providers</h2>
          <p>The current server code supports email notifications through Amazon Simple Email Service (Amazon SES) when SES mode is configured. Notification messages are sent for selected account and queue events. Actual delivery depends on deployment configuration and provider approval. Do not assume that every notification type is delivered by email.</p>
          <p>The application is configured to use a PostgreSQL database. The project owner must identify the production hosting, database region, service providers and any other processors in use before publishing this policy for real users.</p>
        </section>
        <section className="pi-panel">
          <h2>4. Access, security and retention</h2>
          <p>Access to student, staff and administrator functions is controlled by authenticated accounts and role-based permissions. No online service can guarantee absolute security. The project owner must maintain appropriate access controls, backups, monitoring and security updates.</p>
          <p>This project snapshot does not establish a complete public data-retention schedule or a self-service account deletion process. Before production use, the responsible college or service operator must define retention periods, deletion procedures and a process for privacy requests.</p>
        </section>
        <section className="pi-panel">
          <h2>5. Student choices and questions</h2>
          <p>Users should provide accurate information and avoid entering unnecessary sensitive information. For a real deployment, the responsible institution must publish a monitored privacy contact and explain how users can request access, correction or deletion where applicable.</p>
        </section>
        <aside className="pi-notice"><ShieldCheck size={19} /><p>This is a project-level draft based on the current code snapshot, not legal advice. The responsible institution must review it, complete missing operational details and ensure it reflects the deployed system and applicable law before collecting real student data.</p></aside>
      </PageShell>
    );
  }

  return (
    <PageShell page={page}>
      <p className="pi-updated">Draft terms · Review before production use</p>
      <section className="pi-panel">
        <h2>1. Demonstration purpose</h2>
        <p>MyTurn is provided here as a project demonstration of a college queue management application. Meridian College of Technology is fictional. The site does not represent or provide services on behalf of a real college.</p>
      </section>
      <section className="pi-panel">
        <h2>2. Accounts and access</h2>
        <ul>
          <li>Provide accurate account information and keep login credentials confidential.</li>
          <li>Do not access another person's account or attempt to bypass role-based permissions.</li>
          <li>Staff and administrator access is intended for authorised users only.</li>
          <li>Notify the responsible administrator if you believe an account has been accessed without permission.</li>
        </ul>
      </section>
      <section className="pi-panel">
        <h2>3. Token and queue use</h2>
        <ul>
          <li>Choose the department and service that match your request.</li>
          <li>Keep your token details available and follow the status shown in the application.</li>
          <li>Present your token for staff verification when requested.</li>
          <li>Do not create duplicate, misleading or abusive bookings, or interfere with another user's place in a queue.</li>
          <li>Follow instructions provided by authorised college staff.</li>
        </ul>
      </section>
      <section className="pi-panel">
        <h2>4. Availability and accuracy</h2>
        <p>Queue positions, estimated waiting times, notifications and department availability may change. The demonstration is provided for evaluation and may contain sample configuration or test data. It is not a guarantee of service availability or a substitute for instructions from a real institution.</p>
      </section>
      <section className="pi-panel">
        <h2>5. Acceptable use</h2>
        <p>Do not misuse the application, upload harmful content, disrupt service, probe systems without permission or use the demonstration to process real student information without authorisation.</p>
      </section>
      <section className="pi-panel">
        <h2>6. Changes and contact</h2>
        <p>These draft terms may be updated as the project changes. A production operator must publish the identity of the responsible institution, a valid contact channel, applicable complaint procedures and any additional terms required before launch.</p>
      </section>
      <aside className="pi-notice"><FileText size={19} /><p>These are draft project terms, not legal advice. Have the responsible institution review and approve them before production deployment.</p></aside>
    </PageShell>
  );
}
