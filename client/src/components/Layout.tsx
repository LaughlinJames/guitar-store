import { Link, NavLink, Outlet } from "react-router-dom";

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition ${
    isActive
      ? "bg-amber-100 text-amber-950"
      : "text-slate-200 hover:bg-slate-800"
  }`;

export function Layout() {
  return (
    <div className="min-h-svh bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/60 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/" className="text-lg font-semibold tracking-tight text-amber-100">
            Music Store <span className="font-normal text-slate-400">Inventory & POS (learning)</span>
          </Link>
          <nav className="flex flex-wrap gap-1">
            <NavLink to="/" end className={linkClass}>
              Products
            </NavLink>
            <NavLink to="/products/new" className={linkClass}>
              New product
            </NavLink>
            <NavLink to="/inventory" className={linkClass}>
              Inventory
            </NavLink>
            <NavLink to="/pos" className={linkClass}>
              POS
            </NavLink>
            <NavLink to="/events" className={linkClass}>
              Events
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
