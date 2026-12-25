import { LogOut, Menu, Ticket, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { errorMessage } from "../../api/client";
import { useAuth } from "../../auth/AuthProvider";
import type { Role } from "../../types";

interface NavItem {
  to: string;
  label: string;
}

const linksByRole: Record<Role | "ANONYMOUS", NavItem[]> = {
  ANONYMOUS: [{ to: "/", label: "Events" }, { to: "/login", label: "Log in" }, { to: "/register", label: "Register" }],
  ATTENDEE: [{ to: "/", label: "Events" }, { to: "/tickets", label: "My tickets" }],
  ORGANIZER: [{ to: "/organizer", label: "Dashboard" }, { to: "/", label: "Public events" }],
  STAFF: [{ to: "/staff", label: "Check-in" }, { to: "/", label: "Public events" }],
};

const roleLabels: Record<Role, string> = {
  ATTENDEE: "Attendee",
  ORGANIZER: "Organizer",
  STAFF: "Staff",
};

function RoleLabel({ role }: { role: Role }) {
  return (
    <span className="shrink-0 rounded-control border border-white/40 px-1.5 py-0.5 text-xs font-medium text-white/80">
      {roleLabels[role]}
    </span>
  );
}

export function TopNav() {
  const { user, isLoading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const links = isLoading ? [] : linksByRole[user?.role ?? "ANONYMOUS"];

  useEffect(() => setOpen(false), [location.pathname]);

  async function handleLogout() {
    setLeaving(true);
    try {
      await logout();
      navigate("/");
      toast.success("You are logged out.");
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setLeaving(false);
    }
  }

  const itemClass = "flex min-h-11 items-center gap-2 rounded-control px-3 text-sm font-medium";
  const items = (
    <>
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.to === "/"}
          className={({ isActive }) => `${itemClass} ${isActive ? "bg-white text-navy" : "text-white hover:bg-navy-dark"}`}
        >
          {link.label}
        </NavLink>
      ))}
      {user && (
        <button type="button" onClick={handleLogout} disabled={leaving} className={`${itemClass} text-white hover:bg-navy-dark disabled:opacity-60`}>
          <LogOut aria-hidden className="size-4" /> Log out
        </button>
      )}
    </>
  );

  return (
    <header className="bg-navy text-white [&_:focus-visible]:outline-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <Link to="/" className="flex min-h-11 items-center gap-2 font-semibold">
          <Ticket aria-hidden className="size-5" /> Event Ticketing
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {user && (
            <span className="mr-2 flex min-w-0 items-center gap-2">
              <span className="max-w-40 truncate text-sm text-white/80">{user.full_name}</span>
              <RoleLabel role={user.role} />
            </span>
          )}
          {items}
        </nav>
        <button
          type="button"
          className="flex size-11 items-center justify-center rounded-control border border-white/40 md:hidden"
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        </button>
      </div>
      {open && (
        <nav id="mobile-menu" aria-label="Main" className="menu-enter flex flex-col gap-1 border-t border-white/20 px-4 py-2 md:hidden">
          {user && (
            <p className="flex items-center gap-2 px-3 py-2 text-sm text-white/80">
              <span className="min-w-0 truncate">Signed in as {user.full_name}</span>
              <RoleLabel role={user.role} />
            </p>
          )}
          {items}
        </nav>
      )}
    </header>
  );
}
