import React, { useEffect, useMemo, useRef, useState } from "react";
import "./App.css";

/**
 * Book Finder for Alex (College Student)
 * API: https://openlibrary.org/search.json
 * Covers: https://covers.openlibrary.org/b/id/{cover_i}-M.jpg
 */
export default function App() {
  // search mode: title | author | subject | any
  const [mode, setMode] = useState("title");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1); // Open Library uses 1-based page
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState({ docs: [], numFound: 0 });
  const [sort, setSort] = useState("relevance"); // relevance | yearAsc | yearDesc
  const perPage = 20;

  const controllerRef = useRef(null);

  // Build endpoint whenever inputs change
  const endpoint = useMemo(() => {
    const params = new URLSearchParams();
    const value = query.trim();
    if (mode === "title") params.set("title", value);
    else if (mode === "author") params.set("author", value);
    else if (mode === "subject") params.set("subject", value);
    else params.set("q", value); // full text
    params.set("page", String(page));
    params.set("limit", String(perPage));
    return `https://openlibrary.org/search.json?${params.toString()}`;
  }, [mode, query, page]);

  // Fetch on endpoint change (when query is non-empty)
  useEffect(() => {
    if (!query.trim()) {
      setData({ docs: [], numFound: 0 });
      setError("");
      return;
    }
    setLoading(true);
    setError("");
    if (controllerRef.current) controllerRef.current.abort();
    controllerRef.current = new AbortController();

    fetch(endpoint, { signal: controllerRef.current.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Network error: ${res.status}`);
        const json = await res.json();
        setData(json);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "Something went wrong");
      })
      .finally(() => setLoading(false));
  }, [endpoint]);

  // Client-side sort by first publish year
  const sortedDocs = useMemo(() => {
    const docs = data?.docs || [];
    if (sort === "relevance") return docs;
    const copy = [...docs];
    copy.sort((a, b) => {
      const ay = a.first_publish_year ?? 0;
      const by = b.first_publish_year ?? 0;
      return sort === "yearAsc" ? ay - by : by - ay;
    });
    return copy;
  }, [data, sort]);

  const totalPages = useMemo(() => {
    const n = data?.numFound || 0;
    return n ? Math.ceil(n / perPage) : 0;
  }, [data?.numFound]);

  function onSubmit(e) {
    e.preventDefault();
    setPage(1); // reset to first page on new search
  }

  function clearAll() {
    setQuery("");
    setData({ docs: [], numFound: 0 });
    setError("");
    setPage(1);
  }

  return (
    <div className="page">
      <header className="header">
        <div>
          <h1>📚 Book Finder</h1>
          <p className="sub">Search Open Library by title, author, subject, or any keyword.</p>
        </div>

        <form onSubmit={onSubmit} className="searchRow">
          <div className="modeChips">
            {["title", "author", "subject", "any"].map((m) => (
              <label
                key={m}
                className={`chip ${mode === m ? "chipActive" : ""}`}
                onClick={() => setMode(m)}
              >
                <input
                  type="radio"
                  name="mode"
                  checked={mode === m}
                  onChange={() => setMode(m)}
                />
                {m}
              </label>
            ))}
          </div>

          <input
            className="input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              mode === "title"
                ? "Search by book title (e.g., The Hobbit)"
                : mode === "author"
                ? "Search by author (e.g., Agatha Christie)"
                : mode === "subject"
                ? "Search by subject (e.g., Science Fiction)"
                : "Search anything (keywords)"
            }
          />

          <button className="btnPrimary" type="submit">
            Search
          </button>
          <button className="btnGhost" type="button" onClick={clearAll}>
            Clear
          </button>
        </form>
      </header>

      <main className="container">
        <section className="statusRow">
          <div className="left">
            {query && !loading && (
              <span>
                Page <b>{page}</b> of <b>{Math.max(totalPages, 1)}</b> • Found{" "}
                <b>{data?.numFound ?? 0}</b>
              </span>
            )}
          </div>

          <div className="right">
            <span className="label">Sort:</span>
            <select className="select" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="relevance">Relevance</option>
              <option value="yearAsc">First publish year ↑</option>
              <option value="yearDesc">First publish year ↓</option>
            </select>
          </div>
        </section>

        {error && <div className="alert">⚠️ {error}</div>}
        {loading && <div className="loading">Loading books…</div>}
        {!loading && query && sortedDocs.length === 0 && !error && (
          <div className="muted">No results. Try a different keyword or mode.</div>
        )}

        <ul className="grid">
          {sortedDocs.map((b, idx) => (
            <li key={`${b.key}-${idx}`} className="card">
              <div className="coverWrap">
                <img
                  className="cover"
                  src={
                    b.cover_i
                      ? `https://covers.openlibrary.org/b/id/${b.cover_i}-M.jpg`
                      : "https://dummyimage.com/300x400/ededed/aaaaaa&text=No+Cover"
                  }
                  alt={b.title}
                  loading="lazy"
                />
              </div>
              <div className="meta">
                <h3 className="title">{b.title}</h3>
                <p className="authors">
                  {(b.author_name || []).join(", ") || "Unknown author"}
                </p>
                <div className="rowSmall">
                  <span>{b.first_publish_year ? `First: ${b.first_publish_year}` : "Year: —"}</span>
                  <span>{b.edition_count ? `${b.edition_count} ed.` : ""}</span>
                </div>
                <div className="tags">
                  {(b.subject_facet || []).slice(0, 3).map((s) => (
                    <span key={s} className="tag">
                      {s}
                    </span>
                  ))}
                </div>
                <a
                  className="link"
                  href={`https://openlibrary.org${b.key}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on Open Library ↗
                </a>
              </div>
            </li>
          ))}
        </ul>

        {query && !loading && totalPages > 1 && (
          <div className="pager">
            <button
              className="btnGhost"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              ◀ Prev
            </button>
            <span className="pageText">
              Page {page} / {totalPages}
            </span>
            <button
              className="btnGhost"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
            >
              Next ▶
            </button>
          </div>
        )}

        <footer className="footer">
          Built for Alex • Open Library Search + Covers • Pure React state
        </footer>
      </main>
    </div>
  );
}
