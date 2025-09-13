import { Outlet } from 'react-router-dom';
import TopBar from './TopBar';
import BottomNav from './BottomNav';

const Layout = () => {
  return (
    <div className="relative flex min-h-screen w-full flex-col">
      <TopBar />
      <main className="flex-1 pt-16 pb-16">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
};

export default Layout;