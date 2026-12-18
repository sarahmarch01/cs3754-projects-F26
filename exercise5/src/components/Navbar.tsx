/*
 * A simple navigation bar component.
 */
import { NavLink } from 'react-router';

export type NavItem =
  | {
      id: string;
      label: string;
      to: string;
      end?: boolean;
      icon?: React.ReactNode;
      adminonly?: boolean;
      loggedinonly?: boolean;
    }
  | {
      id: string;
      label: string;
      children: Array<{ id: string; label: string; to: string; end?: boolean }>;
      icon?: React.ReactNode;
      adminonly?: boolean;
      loggedinonly?: boolean;
    };

export type AppLayoutData = {
  user: {
    fullname: string;
    admin?: boolean;
    username?: string;
  };
};

function HamburgerMenu() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M4 6h16M4 12h16M4 18h16"
      />
    </svg>
  );
}

export function Navbar({
  leftHeading,
  navItems,
  user,
}: {
  leftHeading: string;
  navItems: NavItem[];
  user: AppLayoutData['user'];
}) {
  return (
    <div className="navbar bg-base-100 shadow-sm">
      <div className="navbar-start">
        {/* Mobile menu */}
        <div className="dropdown">
          <label
            tabIndex={0}
            className="btn btn-ghost lg:hidden"
            aria-label="Open menu"
          >
            <HamburgerMenu />
          </label>
          <ul
            tabIndex={0}
            className="menu menu-sm dropdown-content mt-3 z-[1] p-2 shadow bg-base-100 rounded-box w-56"
          >
            <NavItems navItems={navItems} user={user} variant="mobile" />
          </ul>
        </div>

        <div className="btn btn-ghost text-lg">{leftHeading}</div>
      </div>

      <div className="navbar-center hidden lg:flex">
        <ul className="menu menu-horizontal px-1">
          <NavItems navItems={navItems} user={user} variant="desktop" />
        </ul>
      </div>

      <div className="navbar-end gap-2">
        <span className="hidden sm:inline text-sm opacity-80">
          {user.fullname}
        </span>
      </div>
    </div>
  );
}

function NavItems({
  navItems,
  variant,
  user,
}: {
  navItems: NavItem[];
  variant: 'desktop' | 'mobile';
  user: AppLayoutData['user'];
}) {
  const effectiveNavItems = navItems
    .filter((item) => !item.adminonly || user.admin)
    .filter((item) => !item.loggedinonly || user.username);
  return (
    <>
      {effectiveNavItems.map((item) => {
        if ('to' in item) {
          return (
            <li key={item.id}>
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `gap-2 ${isActive ? 'active' : ''}`
                }
              >
                {item.icon}
                {item.label}
              </NavLink>
            </li>
          );
        }

        // Dropdown
        if (variant === 'mobile') {
          return (
            <li key={item.id}>
              <details>
                <summary className="gap-2">
                  {item.icon}
                  {item.label}
                </summary>
                <ul>
                  {item.children.map((c) => (
                    <li key={c.id}>
                      <NavLink
                        to={c.to}
                        end={c.end}
                        className={({ isActive }) => (isActive ? 'active' : '')}
                      >
                        {c.label}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          );
        }

        // Desktop dropdown (no external deps)
        return (
          <li key={item.id}>
            <details>
              <summary className="gap-2">{item.label}</summary>
              <ul className="p-2 bg-base-100 rounded-box shadow">
                {item.children.map((c) => (
                  <li key={c.id}>
                    <NavLink
                      to={c.to}
                      end={c.end}
                      className={({ isActive }) => (isActive ? 'active' : '')}
                    >
                      {c.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        );
      })}
    </>
  );
}
