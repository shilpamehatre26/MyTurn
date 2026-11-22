import { useState } from "react"
import type { FormEvent } from "react";
import { api } from "../../api/client";
import { Alert, Field, FullPageSpinner, Spinner } from "../../components/ui";
import { useFetch } from "../../hooks/useFetch";
import type { CollegeDetail } from "../../types/catalog";
import { errorInfo } from "../../utils/errors";

type Msg = { kind: "ok" | "error"; text: string } | null;

function CollegeForm({ college, onSaved }: { college: CollegeDetail; onSaved: () => void }) {
  const [name, setName] = useState(college.name);
  const [address, setAddress] = useState(college.address ?? "");
  const [email, setEmail] = useState(college.contactEmail ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setMsg(null); setErrors({});
    try {
      await api(`/colleges/${college.id}`, { method: "PATCH", body: { name, address, contactEmail: email } });
      onSaved();
      setMsg({ kind: "ok", text: "College details saved." });
    } catch (err) {
      const i = errorInfo(err);
      setMsg({ kind: "error", text: i.message });
      setErrors(i.fields);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="row2">
        <Field label="College name" htmlFor="c-name" error={errors.name}>
          <input id="c-name" className="input" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errors.name} />
        </Field>
        <Field label="College code" htmlFor="c-code" hint="The code cannot be changed.">
          <input id="c-code" className="input" value={college.code} disabled />
        </Field>
      </div>
      <Field label="Address" htmlFor="c-address" error={errors.address}>
        <input id="c-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} />
      </Field>
      <Field label="Contact email" htmlFor="c-email" error={errors.contactEmail}>
        <input id="c-email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errors.contactEmail} />
      </Field>
      <div><button className="btn btn-primary" disabled={busy}>{busy && <Spinner label="Saving" />} Save changes</button></div>
    </form>
  );
}

function NewCollegeForm() {
  const empty = { name: "", code: "", address: "", contactEmail: "" };
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setMsg(null); setErrors({});
    try {
      await api("/colleges", { method: "POST", body: f });
      setMsg({ kind: "ok", text: `${f.name} was added and now appears in the registration list.` });
      setF(empty);
    } catch (err) {
      const i = errorInfo(err);
      setMsg({ kind: "error", text: i.message });
      setErrors(i.fields);
    } finally {
      setBusy(false);
    }
  }
  const set = (k: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  return (
    <form className="form" onSubmit={submit} noValidate>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
      <div className="row2">
        <Field label="College name" htmlFor="n-name" error={errors.name}>
          <input id="n-name" className="input" value={f.name} onChange={set("name")} aria-invalid={!!errors.name} />
        </Field>
        <Field label="College code" htmlFor="n-code" error={errors.code} hint="2 to 10 letters or numbers, e.g. NIT">
          <input id="n-code" className="input" value={f.code} onChange={set("code")} aria-invalid={!!errors.code} />
        </Field>
      </div>
      <div className="row2">
        <Field label="Address (optional)" htmlFor="n-address" error={errors.address}>
          <input id="n-address" className="input" value={f.address} onChange={set("address")} />
        </Field>
        <Field label="Contact email (optional)" htmlFor="n-email" error={errors.contactEmail}>
          <input id="n-email" className="input" type="email" value={f.contactEmail} onChange={set("contactEmail")} />
        </Field>
      </div>
      <div><button className="btn btn-primary" disabled={busy}>{busy && <Spinner label="Adding" />} Add college</button></div>
    </form>
  );
}

export default function College() {
  const { data, error, loading, reload } = useFetch<{ college: CollegeDetail }>("/colleges/mine");
  if (loading) return <FullPageSpinner />;
  if (error || !data) return <Alert>{error || "Could not load your college."}</Alert>;

  return (
    <>
      <h1 className="page-title">College</h1>
      <p className="page-sub">Details shown to students and staff.</p>
      <div className="stack">
        <section className="panel">
          <h2 className="panel-title">{data.college.name}</h2>
          <CollegeForm college={data.college} onSaved={reload} />
        </section>
        <section className="panel">
          <h2 className="panel-title">Add another college</h2>
          <p className="muted small" style={{ marginBottom: 16 }}>
            New colleges appear in the student registration list. Administrator accounts for other colleges are added in a later update.
          </p>
          <NewCollegeForm />
        </section>
      </div>
    </>
  );
}

