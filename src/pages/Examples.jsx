import { NavLink, useNavigate, useParams } from "react-router";
import { EXAMPLES } from "../lib/examples";
import ExampleView from "../components/ExampleView";

const GROUPS = ["Simple", "Complex"].map((kind) => ({
  kind,
  items: EXAMPLES.filter((e) => e.kind === kind),
}));

export default function Examples() {
  const { id } = useParams();
  const navigate = useNavigate();
  const example = EXAMPLES.find((e) => e.id === id);

  return (
    <section className={example ? "examples open" : "examples"}>
      {example && (
        <aside className="examples-side">
          <NavLink to="/examples" end className="examples-all">
            All views
          </NavLink>

          {GROUPS.map((g) => (
            <div key={g.kind} className="examples-group">
              <h3>{g.kind}</h3>
              {g.items.map((e) => (
                <NavLink key={e.id} to={`/examples/${e.id}`}>
                  {e.title}
                </NavLink>
              ))}
            </div>
          ))}
        </aside>
      )}

      {example ? (
        <ExampleView key={example.id} example={example} />
      ) : (
        <div className="table-wrap examples-list">
          <table className="data-table clickable">
            <thead>
              <tr>
                <th>Type</th>
                <th>View</th>
                <th>Input</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLES.map((e) => (
                <tr key={e.id} onClick={() => navigate(`/examples/${e.id}`)}>
                  <td>{e.kind}</td>
                  <td>{e.title}</td>
                  <td>{e.param.label}</td>
                  <td className="wrap">{e.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="floor-trim" />
    </section>
  );
}
