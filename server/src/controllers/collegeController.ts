import { pool } from "../db/pool";
import { logAudit } from "../services/audit";
import { asyncHandler } from "../utils/asyncHandler";
import { HttpError } from "../utils/httpError";
import { buildUpdate } from "../utils/sql";
import type { CollegeCreateInput, CollegeUpdateInput } from "../validators/catalog";

const shape = (r: Record<string, any>) => ({
  id: r.id as string,
  name: r.name as string,
  code: r.code as string,
  address: (r.address as string | null) ?? null,
  contactEmail: (r.contact_email as string | null) ?? null,
  isActive: r.is_active as boolean,
});

// Public: used by the registration form.
export const listPublic = asyncHandler(async (_req, res) => {
  const { rows } = await pool.query("SELECT id, name, code FROM colleges WHERE is_active ORDER BY name");
  res.json({ colleges: rows });
});

export const getMine = asyncHandler(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM colleges WHERE id = $1", [req.user!.collegeId]);
  if (!rows[0]) throw new HttpError(404, "College not found");
  res.json({ college: shape(rows[0]) });
});

export const create = asyncHandler(async (req, res) => {
  const b = req.body as CollegeCreateInput;
  const { rows } = await pool.query(
    `INSERT INTO colleges(name, code, address, contact_email) VALUES ($1,$2,$3,$4) RETURNING *`,
    [b.name, b.code, b.address || null, b.contactEmail || null]
  );
  await logAudit({
    collegeId: req.user!.collegeId, actorId: req.user!.id, action: "college.create",
    entityType: "college", entityId: rows[0].id, metadata: { code: b.code }, ip: req.ip,
  });
  res.status(201).json({ college: shape(rows[0]) });
});

export const update = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (id !== req.user!.collegeId) throw new HttpError(403, "You can only edit your own college");
  const b = req.body as CollegeUpdateInput;
  const { sets, values } = buildUpdate(b, { name: "name", address: "address", contactEmail: "contact_email" });
  if (!sets.length) throw new HttpError(400, "Nothing to update");
  const { rows } = await pool.query(
    `UPDATE colleges SET ${sets.join(", ")}, updated_at = now() WHERE id = $${values.length + 1} RETURNING *`,
    [...values, id]
  );
  await logAudit({
    collegeId: id, actorId: req.user!.id, action: "college.update",
    entityType: "college", entityId: id, metadata: b, ip: req.ip,
  });
  res.json({ college: shape(rows[0]) });
});