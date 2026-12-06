"use client";

import { useMemo, useState } from "react";
import { Download, MoreHorizontal, Search } from "lucide-react";
import { AppShell } from "../../components/app-shell";

const demoBooks = [
  { id: "1", accession: "LIB-001", title: "Introduction to Algorithms", author: "Thomas H. Cormen", category: "Computer Science", copies: 8, status: "AVAILABLE" },
  { id: "2", accession: "LIB-002", title: "Clean Code", author: "Robert C. Martin", category: "Software Engineering", copies: 3, status: "AVAILABLE" },
  { id: "3", accession: "LIB-003", title: "Engineering Mechanics", author: "R. C. Hibbeler", category: "Engineering", copies: 0, status: "ISSUE_ONLY" },
  { id: "4", accession: "LIB-004", title: "A Brief History of Time", author: "Stephen Hawking", category: "Physics", copies: 5, status: "AVAILABLE" },
];

export default function LibraryPage() {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const books = useMemo(
    () => demoBooks.filter((book) =>
      `${book.title} ${book.author} ${book.accession} ${book.category}`
        .toLowerCase()
        .includes(search.toLowerCase())),
    [search]
  );

  function exportBooks() {
    const csv = ["accession,title,author,category,copies,status", ...books.map((book) =>
      [book.accession, book.title, book.author, book.category, book.copies, book.status].join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "library-books.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus resources</p><h1>Library</h1></div>
        <button className="button button-primary" type="button" onClick={() => setDialogOpen(true)}>Add book</button>
      </div>
      <section className="kpi-grid">
        <article className="kpi-card"><span>Total titles</span><strong>1,248</strong><small>Across 18 categories</small></article>
        <article className="kpi-card"><span>Available copies</span><strong>3,486</strong><small>Ready to issue</small></article>
        <article className="kpi-card"><span>Books issued</span><strong>624</strong><small>32 due this week</small></article>
        <article className="kpi-card"><span>Overdue</span><strong>17</strong><small>Follow-up required</small></article>
      </section>
      <section className="data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search books…" /></label>
          <button className="button button-secondary" type="button" onClick={exportBooks}><Download size={16} /> Export</button>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Accession</th><th>Title</th><th>Author</th><th>Category</th><th>Copies</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {books.map((book) => (
                <tr key={book.id}>
                  <td><strong>{book.accession}</strong></td>
                  <td>{book.title}</td><td>{book.author}</td><td>{book.category}</td>
                  <td>{book.copies}</td>
                  <td><span className={`status-badge ${book.copies === 0 ? "leave" : ""}`}>{book.status}</span></td>
                  <td><button className="icon-button" type="button" aria-label={`Actions for ${book.title}`} onClick={() => setNotice(`Actions opened for ${book.title}.`)}><MoreHorizontal size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="table-footer"><span>{books.length} titles shown</span></footer>
      </section>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <form className="action-dialog" onSubmit={(event) => { event.preventDefault(); setDialogOpen(false); setNotice("Book draft created."); }}>
            <h2>Add book</h2>
            <label>Title<input name="title" required placeholder="Book title" /></label>
            <label>Author<input name="author" required placeholder="Author name" /></label>
            <label>Accession number<input name="accession" required placeholder="LIB-005" /></label>
            <label>Category<select><option>Computer Science</option><option>Engineering</option><option>Physics</option><option>Commerce</option></select></label>
            <label>Copies<input name="copies" type="number" min="1" defaultValue="1" required /></label>
            <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button button-primary" type="submit">Create book</button></div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
