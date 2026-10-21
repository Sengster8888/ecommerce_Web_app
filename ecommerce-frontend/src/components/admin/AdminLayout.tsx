import React from 'react';
import { Outlet } from 'react-router-dom';
import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { AdminSidebarProvider, useAdminSidebar } from './AdminSidebarContext';
import './admin.css';

const AdminLayoutInner: React.FC = () => {
  const { isMobileOpen, setIsMobileOpen } = useAdminSidebar();

  return (
    <div className="admin-layout">
      {/* Mobile background overlay */}
      <div 
        className={`mobile-backdrop ${isMobileOpen ? 'open' : ''}`}
        onClick={() => setIsMobileOpen(false)}
      />

      {/* Modern Sidebar */}
      <AdminSidebar />

      {/* Main Container */}
      <div className="admin-main-content">
        <AdminHeader />
        <main className="admin-page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export const AdminLayout: React.FC = () => {
  return (
    <AdminSidebarProvider>
      <AdminLayoutInner />
    </AdminSidebarProvider>
  );
};
