import { LogOut, Menu, Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/client/theme";

type Props = {
  title: string;
  menuOpen: boolean;
  session?: { operator: boolean; readOnly: boolean };
  onToggleMenu: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
};

export function Topbar({ title, menuOpen, session, onToggleMenu, onSignIn, onSignOut }: Props) {
  const { theme, toggle } = useTheme();
  const canSignIn = session && !session.operator && !session.readOnly;
  return (
    <header className="topbar">
      <div className="breadcrumb">
        <button
          className="icon-button mobile-menu"
          onClick={onToggleMenu}
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          aria-controls="sidebar"
        >
          <Menu size={20} />
        </button>
        <span>Workspace</span>
        <span className="slash">/</span>
        <strong>{title}</strong>
      </div>
      <div className="top-actions">
        {session && !canSignIn && (
          <span className="access-pill">{session.operator ? "Operator" : "Read-only"}</span>
        )}
        <button
          className="icon-button"
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          onClick={toggle}
        >
          {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        {session?.operator && (
          <button className="icon-button" aria-label="Sign out" onClick={onSignOut}>
            <LogOut size={18} />
          </button>
        )}
        {canSignIn && (
          <button className="button small" onClick={onSignIn}>
            Operator sign in
          </button>
        )}
      </div>
    </header>
  );
}
