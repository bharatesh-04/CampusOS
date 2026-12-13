"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Pencil, Search, Trash2 } from "lucide-react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";
import type { LibraryBook } from "../../lib/api";

const EMPTY_BOOKS: Awaited<ReturnType<typeof api.libraryBooks>>["items"] = [];

function message(error: unknown) {
  return error instanceof ApiError ? error.message : "The book could not be saved.";
}

function csvCell(value: string | number) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

export default function LibraryPage() {
  const session = useAuthStore((state) => state.session);
  const tenantId = session?.tenantId ?? "";
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<LibraryBook | null>(null);
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const booksQuery = useQuery({
    queryKey: ["library-books", tenantId, search],
    queryFn: () => api.libraryBooks(tenantId, 0, 100, search),
    enabled: Boolean(tenantId),
  });
  const books = booksQuery.data?.items ?? EMPTY_BOOKS;
  const inventory = useMemo(() => ({
    copies: books.reduce((total, book) => total + book.totalCopies, 0),
    available: books.reduce((total, book) => total + book.availableCopies, 0),
    categories: new Set(books.map((book) => book.category).filter(Boolean)).size,
  }), [books]);
  const createBook = useMutation({
    mutationFn: api.createLibraryBook,
    onSuccess: async (book) => {
      await queryClient.invalidateQueries({ queryKey: ["library-books", tenantId] });
      setDialogOpen(false);
      setNotice(`${book.title} was added to the library inventory.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const updateBook = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Parameters<typeof api.updateLibraryBook>[1] }) =>
      api.updateLibraryBook(id, body),
    onSuccess: async (book) => {
      await queryClient.invalidateQueries({ queryKey: ["library-books", tenantId] });
      setDialogOpen(false);
      setEditingBook(null);
      setNotice(`${book.title} was updated.`);
    },
    onError: (error) => setFormError(message(error)),
  });
  const deleteBook = useMutation({
    mutationFn: api.deleteLibraryBook,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["library-books", tenantId] });
      setNotice("Book removed from the library inventory.");
    },
    onError: (error) => setFormError(message(error)),
  });

  function exportBooks() {
    const csv = [
      ["accession", "title", "author", "category", "total_copies", "available_copies", "status"].map(csvCell).join(","),
      ...books.map((book) => [
        book.accessionNumber, book.title, book.author, book.category ?? "",
        book.totalCopies, book.availableCopies, book.status,
      ].map(csvCell).join(",")),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "library-books.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  function submitBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const copies = Number(form.get("copies"));
    const availableCopies = Number(form.get("availableCopies"));
    if (!Number.isInteger(copies) || copies < 0 || !Number.isInteger(availableCopies)
      || availableCopies < 0 || availableCopies > copies) {
      setFormError("Available copies must be between zero and total copies.");
      return;
    }
    const body = {
      accessionNumber: String(form.get("accessionNumber") ?? "").trim(),
      title: String(form.get("title") ?? "").trim(),
      author: String(form.get("author") ?? "").trim(),
      isbn: String(form.get("isbn") ?? "").trim() || null,
      category: String(form.get("category") ?? "").trim() || null,
      shelfLocation: String(form.get("shelfLocation") ?? "").trim() || null,
      totalCopies: copies,
      availableCopies,
      status: availableCopies > 0 ? "AVAILABLE" : "ISSUE_ONLY",
    };
    if (editingBook) {
      updateBook.mutate({ id: editingBook.id, body });
    } else {
      createBook.mutate(body);
    }
  }

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus resources</p><h1>Library</h1></div>
        <button className="button button-primary" type="button" onClick={() => {
          setFormError("");
          setNotice("");
          setEditingBook(null);
          setDialogOpen(true);
        }} disabled={!tenantId}>Add book</button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {!tenantId && <p className="form-error" role="status">Sign in to manage library inventory.</p>}
      {booksQuery.error && <p className="form-error" role="alert">{message(booksQuery.error)}</p>}
      <section className="kpi-grid">
        <article className="kpi-card"><span>Matching titles</span><strong>{booksQuery.data?.total ?? "—"}</strong><small>Based on current search</small></article>
        <article className="kpi-card"><span>Total copies</span><strong>{inventory.copies}</strong><small>In the loaded inventory results</small></article>
        <article className="kpi-card"><span>Available copies</span><strong>{inventory.available}</strong><small>In the loaded inventory results</small></article>
        <article className="kpi-card"><span>Categories</span><strong>{inventory.categories}</strong><small>In the loaded inventory results</small></article>
      </section>
      <section className="data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <label className="table-search">
            <Search size={16} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search books…" />
          </label>
          <button className="button button-secondary" type="button" onClick={exportBooks} disabled={books.length === 0}>
            <Download size={16} /> Export results
          </button>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Accession</th><th>Title</th><th>Author</th><th>Category</th><th>Copies</th><th>Available</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {books.map((book) => (
                <tr key={book.id}>
                  <td><strong>{book.accessionNumber}</strong></td>
                  <td>{book.title}</td>
                  <td>{book.author}</td>
                  <td>{book.category || "—"}</td>
                  <td>{book.totalCopies}</td>
                  <td>{book.availableCopies}</td>
                  <td><span className={`status-badge ${book.availableCopies === 0 ? "leave" : ""}`}>{book.status}</span></td>
                  <td className="row-actions">
                    <button className="icon-button" type="button" aria-label={`Edit ${book.title}`} onClick={() => {
                      setEditingBook(book);
                      setFormError("");
                      setDialogOpen(true);
                    }}><Pencil size={15} /></button>
                    <button className="icon-button danger-action" type="button" aria-label={`Delete ${book.title}`} disabled={deleteBook.isPending} onClick={() => {
                      if (window.confirm(`Remove "${book.title}" from the library?`)) deleteBook.mutate(book.id);
                    }}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
              {!booksQuery.isLoading && books.length === 0 && <tr><td colSpan={8}>No books match this search.</td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="table-footer">
          <span>{booksQuery.isLoading ? "Loading library inventory…" : `${books.length} shown of ${booksQuery.data?.total ?? 0} matching books`}</span>
        </footer>
      </section>
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !createBook.isPending) setDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitBook}>
            <h2>{editingBook ? "Edit book" : "Add book"}</h2>
            <label>Title<input name="title" required maxLength={300} defaultValue={editingBook?.title ?? ""} /></label>
            <label>Author<input name="author" required maxLength={200} defaultValue={editingBook?.author ?? ""} /></label>
            <label>Accession number<input name="accessionNumber" required maxLength={64} defaultValue={editingBook?.accessionNumber ?? ""} /></label>
            <label>Category<input name="category" maxLength={100} defaultValue={editingBook?.category ?? ""} /></label>
            <label>ISBN<input name="isbn" maxLength={32} defaultValue={editingBook?.isbn ?? ""} /></label>
            <label>Shelf location<input name="shelfLocation" maxLength={100} defaultValue={editingBook?.shelfLocation ?? ""} /></label>
            <label>Total copies<input name="copies" type="number" min="0" defaultValue={editingBook?.totalCopies ?? 1} required /></label>
            <label>Available copies<input name="availableCopies" type="number" min="0" defaultValue={editingBook?.availableCopies ?? 1} required /></label>
            {formError && <p className="form-error" role="alert">{formError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => { setDialogOpen(false); setEditingBook(null); }} disabled={createBook.isPending || updateBook.isPending}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createBook.isPending || updateBook.isPending}>
                {createBook.isPending || updateBook.isPending ? "Saving…" : editingBook ? "Save changes" : "Create book"}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
