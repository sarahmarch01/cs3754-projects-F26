/*
 * The main application entry point
 *
 * Child routes are rendered under `<Outlet />`
 */
import { Outlet, useRouteLoaderData } from 'react-router';
import { Navbar } from './components/Navbar';
import type { NavItem } from './components/Navbar';

function App({ navItems }: { navItems: NavItem[] }) {
  const userData = useRouteLoaderData('root');
  const user = (userData.isOk && userData.value) ?? {
    admin: false,
  };

  return (
    <>
      <div className="min-h-screen bg-base-200">
        <Navbar leftHeading="App Stage 2" navItems={navItems} user={user} />

        <main className="p-3">
          <div className="mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </>
  );
}

export default App;
