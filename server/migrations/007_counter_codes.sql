-- Add readable counter codes for the approved MyTurn catalogue.
-- Existing numeric counter_number values and all token/counter relationships are preserved.
ALTER TABLE counters ADD COLUMN IF NOT EXISTS counter_code TEXT;

UPDATE counters c
   SET counter_code = p.prefix || LPAD(c.counter_number::text, 2, '0')
  FROM departments d,
       (SELECT 'ADM'::text AS dept_code, 'A'::text AS prefix
        UNION ALL SELECT 'EXM', 'E'
        UNION ALL SELECT 'ACC', 'F'
        UNION ALL SELECT 'STS', 'R'
        UNION ALL SELECT 'SCH', 'S'
        UNION ALL SELECT 'LIB', 'L'
        UNION ALL SELECT 'PLC', 'P'
        UNION ALL SELECT 'SSG', 'G') p
 WHERE d.id = c.department_id
   AND d.code = p.dept_code
   AND c.counter_number IS NOT NULL
   AND (c.counter_code IS NULL OR c.counter_code = '');

CREATE UNIQUE INDEX IF NOT EXISTS uq_counters_department_code
  ON counters(department_id, counter_code)
  WHERE counter_code IS NOT NULL;