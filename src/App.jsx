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

const F1_RED = "#E10600";

function Home() {
  return (
    <>
      <svg
        viewBox="0 0 800 400"
        role="img"
        aria-label="Team Innerjoined, CSS 475, Project coming soon"
      >
        <g
          fill={F1_RED}
          textAnchor="middle"
          fontFamily="'Titillium Web', sans-serif"
        >
          <text x="400" y="150" fontSize="72" fontWeight="900">
            Team Innerjoined
          </text>
          <text x="400" y="230" fontSize="40" fontWeight="600">
            CSS 475
          </text>
        </g>
      </svg>
      <Link to="/explore" className="btn">
        Data Explorer
      </Link>
      <Link to="/query" className="btn">
        Query
      </Link>
      <Link to="/login" className="btn">
        Moderators
      </Link>
    </>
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
        Innerjoined
      </Link>
      <div className="navbar-links">
        <NavLink to="/explore">Data Explorer</NavLink>
        <NavLink to="/query">Query</NavLink>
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
          <Route path="/login" element={<Login />} />
          <Route path="/moderators" element={<Moderators />} />
        </Route>
      </Routes>
    </main>
  );
}
