import React, { ReactNode } from 'react';
import Navbar from '../Navbar';

interface ProtectedLayoutProps {
  children: ReactNode;
}

const ProtectedLayout = ({ children }: ProtectedLayoutProps) => {
  return (
    <div className="flex min-h-screen w-full bg-background">
      <Navbar />
      <main className="flex-1 ml-0 md:ml-64 p-4 md:p-6 overflow-x-hidden">
        <div className="max-w-full">
          {children}
        </div>
      </main>
    </div>
  );
};

export default ProtectedLayout;