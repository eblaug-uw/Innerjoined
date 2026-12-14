import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { supabase } from "../lib/supabase";
import TableEditor from "../components/TableEditor";

export default function Moderators() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <p className="muted">Loading…</p>;

  if (!session) return <Navigate to="/login" replace />;

  return (
    <section className="explorer">
      <TableEditor />
    </section>
  );
}
