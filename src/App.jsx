import { Routes, Route, Link } from "react-router";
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

function ExplorerPage() {
  return (
    <>
      <Link to="/" className="back">
        ← Home
      </Link>
      <DataExplorer />
    </>
  );
}

function QueryRoute() {
  return (
    <>
      <Link to="/" className="back">
        ← Home
      </Link>
      <QueryEditor />
    </>
  );
}

export default function App() {
  return (
    <main className="stage">
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<ExplorerPage />} />
        <Route path="/query" element={<QueryRoute />} />
        <Route
          path="/login"
          element={
            <>
              <Link to="/" className="back">
                ← Home
              </Link>
              <Login />
            </>
          }
        />
        <Route
          path="/moderators"
          element={
            <>
              <Link to="/" className="back">
                ← Home
              </Link>
              <Moderators />
            </>
          }
        />
      </Routes>
    </main>
  );
}
