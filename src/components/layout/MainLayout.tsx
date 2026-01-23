
import Navbar from '@/components/Navbar';
import { Outlet } from 'react-router-dom';

const MainLayout = () => {
  return (
    <div className="bg-background min-h-screen">
      <Navbar />
      <main className="p-6 md:p-10 md:ml-64">
        <Outlet />
      </main>
    </div>
  );
};

export default MainLayout;
