import React from 'react';
import { 
  Menu, 
  Search, 
  Bell, 
  ShieldCheck
} from 'lucide-react';
import { useAdminSidebar } from './AdminSidebarContext';
import { ThemeToggleButton } from '../common/ThemeToggleButton';

export const AdminHeader: React.FC = () => {
  const { toggleMobileMenu } = useAdminSidebar();

  return (
    <header className="admin-header">
      <div className="header-left">
        <button 
          className="mobile-toggle-btn"
          onClick={toggleMobileMenu}
          aria-label="Toggle Menu"
        >
          <Menu size={20} />
        </button>

        <div className="header-search">
          <Search size={16} className="header-search-icon" />
          <input 
            type="text" 
            placeholder="Search orders, products, customers..." 
          />
          {/* <span className="search-shortcut-badge">Ctrl K</span> */}
        </div>
      </div>

      <div className="header-actions">
        <ThemeToggleButton variant="icon" size="sm" />

        {/* Notifications Icon with dot */}
        <button 
          className="header-icon-action"
          title="System Notifications"
          aria-label="System Notifications"
        >
          <Bell size={18} />
          <span className="notification-dot"></span>
        </button>

        {/* Security / System indicator */}
        <div 
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg"
          title="Protected Admin Environment"
        >
          <ShieldCheck size={14} />
          <span className="font-medium">Admin Mode</span>
        </div>
      </div>
    </header>
  );
};
