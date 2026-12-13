import { useEffect, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { supabase } from "../lib/supabase";
import TableEditor from "../components/TableEditor";

export default function Moderators() {
  const [session, setSession] = useState(undefined);
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  async function signOut() {
    navigate("/");
    await supabase.auth.signOut();
  }

  if (session === undefined) return <p className="muted">Loading…</p>;

  if (!session) return <Navigate to="/login" replace />;

  return (
    <section className="explorer">
      <div>
        <TableEditor />
      </div>
      <div>
        {" "}
        <p>Logged in as {session.user.email}</p>
        <button onClick={signOut}>Sign out</button>
      </div>
    </section>
  );
}
