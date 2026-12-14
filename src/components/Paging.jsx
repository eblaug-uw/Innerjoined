const PAGE_SIZES = [25, 50, 100, 250, 500];

export function TableBar({ total, active, pageSize, onPageSize }) {
  return (
    <div className="table-bar">
      <span className="muted">
        {total.toLocaleString()} rows
        {active > 0 && ` · ${active} filter${active > 1 ? "s" : ""}`}
      </span>
      <label className="page-size">
        Rows per page
        <select
          value={pageSize}
          onChange={(e) => onPageSize(Number(e.target.value))}
        >
          {PAGE_SIZES.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

export function Pager({ page, lastPage, onPage }) {
  if (lastPage === 0) return null;

  return (
    <div className="pager">
      <button disabled={page === 0} onClick={() => onPage(page - 1)}>
        ‹ Prev
      </button>
      <span className="muted">
        Page {page + 1} of {lastPage + 1}
      </span>
      <button disabled={page >= lastPage} onClick={() => onPage(page + 1)}>
        Next ›
      </button>
    </div>
  );
}
