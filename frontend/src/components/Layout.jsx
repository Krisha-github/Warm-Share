import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const SECTIONS = [
  { path: "/",             label: "Dashboard",              roles: ["donor", "ngo", "admin"] },
  { path: "/marketplace",  label: "Donation Marketplace",   roles: ["donor", "ngo", "admin"] },
  { path: "/allocation",   label: "Smart Allocation",       roles: ["ngo", "admin"] },
  { path: "/deliveries",   label: "Volunteer & Delivery",   roles: ["donor", "ngo", "admin"] },
  { path: "/map",          label: "Live Relief Map",        roles: ["donor", "ngo", "admin"] },
];

export default function Layout() {
  const { role, setRole } = useAuth();

  return (
    <div className="app">
      <header>
        <h2>Warm Share</h2>
        <nav>
          {SECTIONS.filter((s) => s.roles.includes(role)).map((s) => (
            <NavLink key={s.path} to={s.path} end={s.path === "/"}>
              {s.label}
            </NavLink>
          ))}
        </nav>
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="donor">Donor</option>
          <option value="ngo">NGO</option>
          <option value="admin">Admin</option>
        </select>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
}
