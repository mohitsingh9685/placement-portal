import { useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import useAuth from "../auth/useAuth.js";
import BatchSwitch from "../batch/BatchSwitch.jsx";
import useNotifications from "../notifications/useNotifications.js";
import useTheme from "../theme/useTheme.js";
import API from "../api/axios";
import Logo from "./Logo.jsx";
import { Bell, List, Moon, Search, SignOut, Sun, UserCircle } from "./icons.js";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "./ui/dropdown-menu.jsx";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "./ui/sheet.jsx";
import { cn } from "@/lib/utils";
import { clearGuestSession, isGuestUser } from "../utils/guestSession";
import { hasPermission, isStaffRole, roleLabel } from "../utils/permissions.js";
import { initials } from "../utils/overview.js";

const focus = "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const tile = `relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border transition-colors hover:bg-card ${focus}`;

function linksFor(user) {
  if (!isStaffRole(user.role)) return [
    { to: "/dashboard", label: "Overview", also: ["/placed"] },
    { to: "/drives", label: "Drives", also: ["/student/company"] },
    ...(isGuestUser(user) ? [] : [{ to: "/off-campus", label: "Off-campus" }]),
    { to: "/applications", label: "Applications" },
    ...(isGuestUser(user) ? [] : [{ to: "/status", label: "Status" }, { to: "/calendar", label: "Calendar" }, { to: "/queries", label: "Queries" }]),
  ];
  return [
    { to: "/admin", label: "Overview", exact: true },
    { to: "/admin/companies", label: "Companies", also: ["/admin/company/", "/admin/edit-company", "/create-company"] },
    hasPermission(user, "companies.manage") && { to: "/admin/off-campus", label: "Off-campus" },
    hasPermission(user, "students.view") && { to: "/admin/students", label: "Students" },
    hasPermission(user, "attendance.manage") && { to: "/admin/status", label: "Status" },
    hasPermission(user, "reports.view") && { to: "/admin/reports", label: "Reports" },
    hasPermission(user, "queries.manage") && { to: "/admin/queries", label: "Queries" },
    { to: "/admin/calendar", label: "Calendar" },
    hasPermission(user, "updates.manage") && { to: "/admin/placed", label: "Placed" },
    user.role === "super_admin" && { to: "/admin/accounts", label: "Admins" },
  ].filter(Boolean);
}

export default function Navbar() {
  const navigate = useNavigate(), { pathname } = useLocation();
  const { user, updateUser } = useAuth(), inbox = useNotifications(), { theme, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false), [term, setTerm] = useState(""), [brokenPicture, setBrokenPicture] = useState("");
  if (!user) return null;

  const isGuest = isGuestUser(user), staff = isStaffRole(user.role), links = linksFor(user);
  const profilePath = staff ? "/admin-profile" : "/profile", unread = inbox?.unreadCount || 0;
  const active = link => link.exact ? pathname === link.to : pathname.startsWith(link.to) || link.also?.some(path => pathname.startsWith(path));

  async function handleLogout() {
    if (isGuest) clearGuestSession();
    else {
      try { await API.post("/auth/logout"); }
      catch (error) { alert(error.response?.data?.message || "Logout could not be confirmed. Please try again."); return; }
    }
    localStorage.removeItem("token");
    updateUser(null);
    navigate("/");
  }
  function search(event) {
    event.preventDefault();
    const value = term.trim();
    navigate(`${staff ? "/admin/companies" : "/drives"}${value ? `?search=${encodeURIComponent(value)}` : ""}`);
    setMenuOpen(false);
  }
  const searchLabel = "Search companies or roles";
  const picture = user.profilePicture?.url !== brokenPicture && user.profilePicture?.url;

  return <nav aria-label="Main" className="sticky top-0 z-50 bg-background">
    <div className="flex h-[52px] w-full items-center gap-3 px-3 sm:px-5">
      <Link to={staff ? "/admin" : "/dashboard"} aria-label="Overview" className={`shrink-0 rounded-lg ${focus}`}><Logo name className="h-[30px]" /></Link>
      {staff && <BatchSwitch />}

      <div className={cn("hidden items-center gap-0.5 lg:flex", staff ? "xl:ml-2" : "lg:ml-4 xl:ml-8")}>
        {links.map(link => <NavLink key={link.to} to={link.to} aria-current={active(link) ? "page" : undefined}
          className={cn("whitespace-nowrap rounded-lg py-1.5 text-[13px] leading-5 transition-colors", staff ? "px-1.5 xl:px-2 min-[1600px]:px-3" : "px-3", focus, active(link) ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{link.label}</NavLink>)}
      </div>

      <form role="search" onSubmit={search} className="ml-auto hidden items-center xl:flex">
        <button type="submit" aria-label="Search" className={tile}><Search weight="bold" className="h-4 w-4" /></button>
        <input value={term} onChange={event => setTerm(event.target.value)} maxLength={100} aria-label={searchLabel} placeholder={staff ? "Search companies" : searchLabel} className={cn("h-9 bg-transparent px-3 text-[13px] outline-none", staff ? "w-[136px] min-[1600px]:w-[200px]" : "w-[200px]")} />
      </form>

      <div className="ml-auto flex items-center gap-1.5 xl:ml-6">
        {isGuest && <span className="mr-1 hidden rounded-lg bg-brand px-2.5 py-1 text-[12px] text-brand-foreground sm:inline">Guest demo</span>}
        <button type="button" onClick={toggle} aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`} className={tile}>{theme === "dark" ? <Sun weight="fill" className="h-4 w-4" /> : <Moon weight="fill" className="h-4 w-4" />}</button>
        {!staff && !isGuest && <Link to="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`} className={tile}>
          <Bell weight="fill" className="h-4 w-4" />{unread > 0 && <span aria-hidden="true" className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-background bg-brand" />}
        </Link>}
        <DropdownMenu>
          <DropdownMenuTrigger aria-label="Your account" className={`flex items-center gap-2.5 rounded-lg ${focus}`}>
            {picture ? <img src={picture} alt="" onError={() => setBrokenPicture(picture)} referrerPolicy="no-referrer" className="h-9 w-9 rounded-lg object-cover" /> : <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-lg bg-foreground text-[13px] text-background">{initials(user.name)}</span>}
            <span className={cn("hidden max-w-[150px] text-left md:block", staff && "lg:hidden min-[1400px]:block")}><span className="block truncate text-[13px] leading-4">{user.name}</span><span className="block truncate text-[12px] leading-4 text-muted-foreground">{staff ? roleLabel(user.role) : isGuest ? "Guest" : [user.course, user.branch].filter(Boolean).join(" · ") || "Student"}</span></span>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">{user.email}</DropdownMenuLabel><DropdownMenuSeparator />
            {!isGuest && <DropdownMenuItem onSelect={() => navigate(profilePath)}><UserCircle weight="fill" />Profile</DropdownMenuItem>}
            <DropdownMenuItem onSelect={handleLogout}><SignOut weight="bold" />Log out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger aria-label="Open menu" className={cn(tile, "lg:hidden")}><List weight="bold" className="h-4 w-4" /></SheetTrigger>
          <SheetContent side="right" className="flex w-[min(320px,86vw)] flex-col gap-1 border-border p-5">
            <SheetTitle className="mb-4"><Logo name /></SheetTitle><SheetDescription className="sr-only">Main navigation</SheetDescription>
            {links.map(link => <Link key={link.to} to={link.to} onClick={() => setMenuOpen(false)} aria-current={active(link) ? "page" : undefined} className={cn("rounded-lg px-4 py-3 text-[16px]", focus, active(link) ? "bg-primary text-primary-foreground" : "hover:bg-card")}>{link.label}</Link>)}
            <form role="search" onSubmit={search} className="mt-4 flex items-center rounded-lg border border-border"><input value={term} onChange={event => setTerm(event.target.value)} maxLength={100} aria-label={searchLabel} placeholder={searchLabel} className="h-11 min-w-0 flex-1 bg-transparent px-3 text-[14px] outline-none" /><button type="submit" aria-label="Search" className="flex h-11 w-11 items-center justify-center"><Search weight="bold" className="h-4 w-4" /></button></form>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  </nav>;
}
