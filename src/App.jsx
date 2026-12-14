import { useEffect, useState } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  Outlet,
  useNavigate,
} from "react-router";
import { supabase } from "./lib/supabase";
import DataExplorer from "./components/DataExplorer";
import QueryEditor from "./components/QueryEditor";
import Login from "./pages/Login";
import Moderators from "./pages/Moderators";
import Examples from "./pages/Examples";

const SLIDES_URL =
  "https://docs.google.com/presentation/d/e/2PACX-1vQOAnzrh5f3W_nDzZ0BfA0jo62TPyblggbrBQQrailk6Xdmk_-sR2t0mEgG9vCIivpnsEZkvnQtSpwK/pubembed?start=false&loop=false&delayms=3000";

function Home() {
  return (
    <div className="home">
      <div className="slides">
        <iframe src={SLIDES_URL} title="Project presentation" allowFullScreen />
      </div>
    </div>
  );
}

function NavBar() {
  const [session, setSession] = useState(null);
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

  return (
    <nav className="navbar">
      <Link to="/" className="navbar-brand">
        Innerjoined - CSS 475
      </Link>
      <div className="navbar-links">
        <NavLink to="/explore">Data Explorer</NavLink>
        <NavLink to="/examples">Example Queries</NavLink>
        <NavLink to="/query">SQL Sandbox</NavLink>
        <NavLink to="/moderators">Moderators</NavLink>
        {session && (
          <button
            type="button"
            className="navbar-signout"
            title={session.user.email}
            onClick={signOut}
          >
            Sign out
          </button>
        )}
      </div>
    </nav>
  );
}

function Layout() {
  return (
    <>
      <NavBar />
      <Outlet />
    </>
  );
}

export default function App() {
  return (
    <main className="stage">
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="/explore" element={<DataExplorer />} />
          <Route path="/query" element={<QueryEditor />} />
          <Route path="/examples" element={<Examples />} />
          <Route path="/examples/:id" element={<Examples />} />
          <Route path="/login" element={<Login />} />
          <Route path="/moderators" element={<Moderators />} />
        </Route>
      </Routes>
    </main>
  );
}
