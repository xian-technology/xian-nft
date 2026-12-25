import { Activity, House, Plus, Search, Store, User } from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Logo } from "./Logo";
import { WalletButton } from "./WalletButton";

const PAGES = [
  { to: "/market", label: "Market" },
  { to: "/collections", label: "Collections" },
  { to: "/activity", label: "Activity" }
];

export function Header() {
  // The market has its own search, next to its filters.
  const searchable = useLocation().pathname !== "/market";
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-base-100">
      <div className="shell flex h-16 items-center gap-2 lg:gap-6">
        <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="PixelSnek home">
          <Logo size={26} />
          <span className="text-lg font-extrabold tracking-tight [font-stretch:118%]">PixelSnek</span>
        </Link>
        <nav className="hidden self-stretch md:flex" aria-label="Main">
          {PAGES.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center border-y-2 border-transparent px-3 text-[0.9375rem] font-semibold transition-colors ${
                  isActive ? "border-b-accent" : "text-muted hover:text-base-content"
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto hidden w-64 lg:block">{searchable && <SearchForm />}</div>
        <Link to="/create" className="btn btn-sm ml-auto hidden md:inline-flex lg:ml-0">
          <Plus size={16} /> Create
        </Link>
        <div className="ml-auto md:ml-0">
          <WalletButton />
        </div>
      </div>
    </header>
  );
}

function SearchForm() {
  const navigate = useNavigate();
  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        const query = String(new FormData(event.currentTarget).get("q")).trim();
        navigate(`/market?${new URLSearchParams({ q: query })}`);
      }}
    >
      <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
      <input
        type="search"
        name="q"
        aria-label="Search art for sale"
        placeholder="Search art for sale"
        className="control min-h-9 py-1.5 pl-9 text-sm"
      />
    </form>
  );
}

const DOCK = [
  { to: "/", label: "Home", icon: House },
  { to: "/market", label: "Market", icon: Store },
  { to: "/create", label: "Create", icon: Plus },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/profile", label: "You", icon: User }
];

/** Thumb-reach navigation on phones. */
export function MobileDock() {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-base-100 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {DOCK.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          className={({ isActive }) =>
            `flex h-15 flex-col items-center justify-center gap-1 border-t-2 border-transparent text-xs font-semibold focus-visible:-outline-offset-4 ${
              isActive ? "border-t-accent" : "text-muted"
            }`
          }
        >
          <Icon size={20} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
