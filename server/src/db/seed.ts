import bcrypt from "bcryptjs";
import type { PoolClient } from "pg";
import { pool, withTransaction } from "./pool";

const PASSWORD = "Password@123";

const DEPARTMENTS = [
  { code: "ADM", slug: "admissions", name: "Admissions & Enrollment", mins: 10, desc: "Admission applications, document checks and enrollment", counters: ["Admission Enquiries", "Application Submission", "Document Verification", "Enrollment & Registration"] },
  { code: "EXM", slug: "examination", name: "Examination & Evaluation", mins: 6, desc: "Examination forms, hall tickets, results and queries", counters: ["Examination Forms", "Hall Tickets", "Results & Revaluation", "Examination Queries"] },
  { code: "ACC", slug: "accounts", name: "Accounts & Fees", mins: 5, desc: "Fee payments, receipts and refunds", counters: ["Fee Payment", "Fee Queries & Receipts", "Refund Requests", "Scholarship Fee Concessions"] },
  { code: "STS", slug: "studentservices", name: "Student Records & Certificates", mins: 7, desc: "Student certificates, academic records and ID cards", counters: ["Bonafide Certificates", "Leaving & Transfer Certificates", "Transcripts & Academic Records", "Student ID Cards"] },
  { code: "SCH", slug: "scholarship", name: "Scholarships & Student Welfare", mins: 8, desc: "Scholarship applications and student welfare", counters: ["Scholarship Applications", "Scholarship Queries", "Government Scholarship Documents", "Student Welfare Support"] },
  { code: "LIB", slug: "library", name: "Library Services", mins: 4, desc: "Library membership, books and clearance", counters: ["Book Issue & Return", "Library Membership", "Library Clearance"] },
  { code: "PLC", slug: "placement", name: "Placement & Career Development", mins: 12, desc: "Placement registration, internships and career guidance", counters: ["Placement Registration", "Internship Assistance", "Career Guidance"] },
  { code: "ADN", slug: "administration", name: "Student Support & Grievances", mins: 8, desc: "General student queries and grievance support", counters: ["General Student Queries", "Grievance Support", "Student Document Corrections"] },
];

const STUDENTS = [
  { email: "student1@meridian.edu", name: "Aarav Sharma", roll: "MIT2024001", course: "B.Tech Computer Science", year: 2 },
  { email: "student2@meridian.edu", name: "Diya Patel",   roll: "MIT2024002", course: "B.Tech Electronics",      year: 3 },
  { email: "student3@meridian.edu", name: "Rohan Mehta",  roll: "MIT2023015", course: "MBA",                     year: 1 },
];

async function upsertUser(c: PoolClient, email: string, fullName: string, role: string, collegeId: string, hash: string) {
  const r = await c.query(
    `INSERT INTO users(college_id, email, password_hash, full_name, role)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name
     RETURNING id`,
    [collegeId, email, hash, fullName, role]
  );
  return r.rows[0].id as string;
}

async function seed() {
  const hash = await bcrypt.hash(PASSWORD, 12);

  await withTransaction(async (c) => {
    const col = await c.query(
      `INSERT INTO colleges(name, code, address, contact_email)
       VALUES ('Meridian Institute of Technology','MIT','12 University Road, Mumbai, Maharashtra','info@meridian.edu')
       ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`
    );
    const collegeId = col.rows[0].id as string;

    await upsertUser(c, "admin@meridian.edu", "Meridian Administrator", "admin", collegeId, hash);

    let n = 1;
    for (const d of DEPARTMENTS) {
      const dr = await c.query(
        `INSERT INTO departments(college_id, name, code, description, avg_service_minutes)
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (college_id, code) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description
         RETURNING id`,
        [collegeId, d.name, d.code, d.desc, d.mins]
      );
      const deptId = dr.rows[0].id as string;

      let firstCounter = "";
      for (const [i, name] of d.counters.entries()) {
        const cr = await c.query(
          `INSERT INTO counters(department_id, name, counter_number, status) VALUES ($1,$2,$3,$4)
           ON CONFLICT (department_id, counter_number) DO UPDATE SET name = EXCLUDED.name
           RETURNING id`,
          [deptId, name, i + 1, i === 0 ? "open" : "closed"]
        );
        if (i === 0) firstCounter = cr.rows[0].id as string;
      }

      const staffId = await upsertUser(c, `staff.${d.slug}@meridian.edu`, `${d.name.replace(" Department", "")} Staff`, "staff", collegeId, hash);
      await c.query(
        `INSERT INTO staff(user_id, employee_code, department_id, counter_id) VALUES ($1,$2,$3,$4)
         ON CONFLICT DO NOTHING`,
        [staffId, `MIT-S${String(n++).padStart(3, "0")}`, deptId, firstCounter]
      );
    }

    for (const s of STUDENTS) {
      const id = await upsertUser(c, s.email, s.name, "student", collegeId, hash);
      await c.query(
        `INSERT INTO students(user_id, college_id, roll_number, course, year_of_study) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT DO NOTHING`,
        [id, collegeId, s.roll, s.course, s.year]
      );
    }
  });

  console.log("Seed complete. All sample accounts use the password: " + PASSWORD);
  console.log("  admin@meridian.edu");
  console.log("  staff.<department>@meridian.edu  e.g. staff.examination@meridian.edu");
  console.log("  student1@meridian.edu, student2@meridian.edu, student3@meridian.edu");
}

seed()
  .catch((e) => { console.error("Seed failed:", e); process.exitCode = 1; })
  .finally(() => pool.end());