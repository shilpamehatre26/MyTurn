import { Link } from "react-router-dom";
import "./legal-pages.css";

function LegalLayout({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="legal-page">
      <div className="legal-card">
        <Link to="/" className="legal-brand">← Back to MyTurn</Link>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated: {updated}</p>
        {children}
        <p className="legal-demo-note">MyTurn is currently a project demonstration. These pages describe the intended service and must be reviewed and adopted by the responsible operator before public production use.</p>
      </div>
    </main>
  );
}

export function PrivacyPolicy() {
  return (
    <LegalLayout title="MyTurn Privacy Policy" updated="November 20, 2026">
      <h2>Information we collect</h2>
      <p>When a student creates an account, MyTurn collects the information entered in the registration form, such as name, college, roll number, email address, course, year of study and mobile number. The service also processes account credentials, queue bookings and in-app notification information.</p>
      <h2>Mobile number verification and SMS</h2>
      <p>If you choose to register and select the SMS consent checkbox, MyTurn sends a one-time transactional verification code to the mobile number you provide. The code is used only to verify the number and complete registration. It expires after five minutes. Message and data rates may apply. MyTurn does not use this registration workflow to send promotional messages.</p>
      <p>Verification codes are not stored in plain text. A temporary registration record is used until verification succeeds or expires. An account is created only after the code is verified successfully.</p>
      <h2>How information is used</h2>
      <p>Information is used to create and secure student accounts, verify mobile numbers, provide queue booking and tracking, deliver service-related notifications, and operate and protect MyTurn.</p>
      <h2>Storage and service providers</h2>
      <p>MyTurn stores application records in its PostgreSQL database. AWS messaging services may process the mobile number and message content to deliver the verification SMS. Information is not intentionally collected for advertising through the registration workflow.</p>
      <h2>Your choices</h2>
      <p>Providing SMS consent is optional until you choose to proceed with student registration; without a verified mobile number, registration cannot be completed. You can stop the registration process before requesting or verifying the code. For questions about information held in a deployed instance, contact the college or service administrator responsible for that instance.</p>
      <h2>Policy changes</h2>
      <p>This policy may be updated as the project and its operational practices change. The published version should be reviewed against the actual deployed configuration.</p>
      <p>See also our <Link to="/terms-of-service">Terms of Service</Link>.</p>
    </LegalLayout>
  );
}

export function TermsOfService() {
  return (
    <LegalLayout title="MyTurn Terms of Service" updated="November 20, 2026">
      <h2>About MyTurn</h2>
      <p>MyTurn is a college queue-management application intended to help students request service tokens, follow queue progress and receive service-related notifications.</p>
      <h2>Student accounts</h2>
      <p>Students must provide accurate registration information and keep their sign-in credentials confidential. Public registration is for students. Staff and administrator access is managed separately by the responsible operator.</p>
      <h2>Mobile verification</h2>
      <p>Student registration requires verification of the mobile number supplied. By selecting the SMS consent checkbox and requesting a code, you ask MyTurn to send a one-time transactional verification SMS. The code expires after five minutes. Message and data rates may apply. An account is not created until the code is successfully verified.</p>
      <h2>Acceptable use</h2>
      <p>Use MyTurn only for legitimate college-related queue services. Do not submit another person's information without permission, interfere with the service, or attempt to access accounts or functions you are not authorized to use.</p>
      <h2>Availability</h2>
      <p>MyTurn is a project demonstration and may be changed, interrupted or unavailable during development and maintenance. Queue information and notifications should be treated as service guidance; follow instructions from authorized college staff.</p>
      <h2>Questions</h2>
      <p>For questions about a deployed instance, contact the college or service administrator responsible for that instance.</p>
      <p>See also our <Link to="/privacy-policy">Privacy Policy</Link>.</p>
    </LegalLayout>
  );
}
