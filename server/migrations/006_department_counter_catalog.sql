-- MyTurn approved college departments and numbered counters (8 departments / 29 counters).
-- Existing department/counter IDs are retained so staff assignments and token history remain valid.
ALTER TABLE counters ADD COLUMN IF NOT EXISTS counter_number INTEGER;

CREATE TEMP TABLE myturn_department_catalog (
  code TEXT PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL, avg_minutes INTEGER NOT NULL
) ON COMMIT DROP;
INSERT INTO myturn_department_catalog VALUES
('ADM','Admissions & Enrollment','Admission applications, document checks and enrollment',10),
('EXM','Examination & Evaluation','Examination forms, hall tickets, results and queries',6),
('ACC','Accounts & Fees','Fee payments, receipts and refunds',5),
('STS','Student Records & Certificates','Student certificates, academic records and ID cards',7),
('SCH','Scholarships & Student Welfare','Scholarship applications and student welfare',8),
('LIB','Library Services','Library membership, books and clearance',4),
('PLC','Placement & Career Development','Placement registration, internships and career guidance',12),
('ADN','Student Support & Grievances','General student queries and grievance support',8);

INSERT INTO departments(college_id,name,code,description,avg_service_minutes)
SELECT c.id,d.name,d.code,d.description,d.avg_minutes
FROM colleges c CROSS JOIN myturn_department_catalog d
ON CONFLICT (college_id,code) DO UPDATE SET
  name=EXCLUDED.name, description=EXCLUDED.description,
  avg_service_minutes=EXCLUDED.avg_service_minutes, is_active=TRUE, updated_at=now();

CREATE TEMP TABLE myturn_counter_catalog (
  department_code TEXT NOT NULL, counter_number INTEGER NOT NULL, name TEXT NOT NULL,
  PRIMARY KEY(department_code,counter_number)
) ON COMMIT DROP;
INSERT INTO myturn_counter_catalog VALUES
('ADM',1,'Admission Enquiries'),('ADM',2,'Application Submission'),('ADM',3,'Document Verification'),('ADM',4,'Enrollment & Registration'),
('EXM',1,'Examination Forms'),('EXM',2,'Hall Tickets'),('EXM',3,'Results & Revaluation'),('EXM',4,'Examination Queries'),
('ACC',1,'Fee Payment'),('ACC',2,'Fee Queries & Receipts'),('ACC',3,'Refund Requests'),('ACC',4,'Scholarship Fee Concessions'),
('STS',1,'Bonafide Certificates'),('STS',2,'Leaving & Transfer Certificates'),('STS',3,'Transcripts & Academic Records'),('STS',4,'Student ID Cards'),
('SCH',1,'Scholarship Applications'),('SCH',2,'Scholarship Queries'),('SCH',3,'Government Scholarship Documents'),('SCH',4,'Student Welfare Support'),
('LIB',1,'Book Issue & Return'),('LIB',2,'Library Membership'),('LIB',3,'Library Clearance'),
('PLC',1,'Placement Registration'),('PLC',2,'Internship Assistance'),('PLC',3,'Career Guidance'),
('ADN',1,'General Student Queries'),('ADN',2,'Grievance Support'),('ADN',3,'Student Document Corrections');

-- Rename existing counters in place, preserving their IDs and staff/token links.
WITH ranked AS (
  SELECT c.id,d.code,ROW_NUMBER() OVER(PARTITION BY d.id ORDER BY c.created_at,c.id)::INTEGER AS rn
  FROM counters c JOIN departments d ON d.id=c.department_id
  WHERE d.code IN (SELECT code FROM myturn_department_catalog)
), mapped AS (
  SELECT r.id,cc.counter_number,cc.name
  FROM ranked r JOIN myturn_counter_catalog cc
    ON cc.department_code=r.code AND cc.counter_number=r.rn
)
UPDATE counters c SET counter_number=m.counter_number,name=m.name,updated_at=now()
FROM mapped m WHERE c.id=m.id;

-- Create any missing counters. Existing rows are never deleted.
INSERT INTO counters(department_id,name,counter_number,status)
SELECT d.id,cc.name,cc.counter_number,'closed'::counter_status
FROM departments d JOIN myturn_counter_catalog cc ON cc.department_code=d.code
WHERE NOT EXISTS (
  SELECT 1 FROM counters existing
  WHERE existing.department_id=d.id AND existing.counter_number=cc.counter_number
);

-- Number any pre-existing counters belonging to other/custom departments as well.
WITH ranked AS (
  SELECT c.id,
         COALESCE((SELECT MAX(existing.counter_number) FROM counters existing
                   WHERE existing.department_id=c.department_id),0)
         + ROW_NUMBER() OVER(PARTITION BY c.department_id ORDER BY c.created_at,c.id)::INTEGER AS next_number
  FROM counters c WHERE c.counter_number IS NULL
)
UPDATE counters c SET counter_number=r.next_number FROM ranked r WHERE c.id=r.id;

-- Keep numbering unique within each department and automatically assign numbers to future counters.
CREATE UNIQUE INDEX IF NOT EXISTS uq_counters_department_number
  ON counters(department_id,counter_number);
ALTER TABLE counters ALTER COLUMN counter_number SET NOT NULL;
