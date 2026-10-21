import React from 'react';
import { Link } from 'react-router-dom';
import { 
  Menu, 
  Search, 
  Bell, 
  ExternalLink,
  ShieldCheck
} from 'lucide-react';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useAdminSidebar } from './AdminSidebarContext';

export const AdminHeader: React.FC = () => {
  const { user } = useAuth();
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
        {/* Live Storefront Quick Link */}
        {/* <Link 
          to="/shop" 
          className="store-preview-btn" 
          target="_blank"
          rel="noopener noreferrer"
          title="Open public storefront"
        >
          <span>Storefront</span>
          <ExternalLink size={14} />
        </Link> */}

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
          className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-lg"
          title="Protected Admin Environment"
        >
          <ShieldCheck size={14} />
          <span className="font-medium">Admin Mode</span>
        </div>
      </div>
    </header>
  );
};
