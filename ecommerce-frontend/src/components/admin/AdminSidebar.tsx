import React from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Package, 
  Boxes,
  FolderTree, 
  ShoppingBag, 
  Users, 
  Percent, 
  CreditCard,
  ChevronLeft, 
  ChevronRight, 
  LogOut 
} from 'lucide-react';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useAdminSidebar } from './AdminSidebarContext';
import { LogoutConfirmModal } from './LogoutConfirmModal';
import { StoreLogo } from '../common/StoreLogo';

interface NavItemConfig {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: string | number;
  end?: boolean;
}

interface NavSectionConfig {
  title: string;
  items: NavItemConfig[];
}

export const AdminSidebar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { isCollapsed, toggleSidebar, isMobileOpen, setIsMobileOpen } = useAdminSidebar();
  const [isLogoutModalOpen, setIsLogoutModalOpen] = React.useState<boolean>(false);
  const [isLoggingOut, setIsLoggingOut] = React.useState<boolean>(false);

  const handleConfirmLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout failed:', error);
    } finally {
      setIsLoggingOut(false);
      setIsLogoutModalOpen(false);
    }
  };

  const navSections: NavSectionConfig[] = [
    {
      title: 'Main',
      items: [
        {
          to: '/admin',
          label: 'Dashboard',
          icon: <LayoutDashboard size={20} />,
          end: true,
        },
      ],
    },
    {
      title: 'Management',
      items: [
        {
          to: '/admin/products',
          label: 'Products',
          icon: <Package size={20} />,
        },
        {
          to: '/admin/inventory',
          label: 'Inventory',
          icon: <Boxes size={20} />,
        },
        {
          to: '/admin/categories',
          label: 'Categories',
          icon: <FolderTree size={20} />,
        },
        {
          to: '/admin/orders',
          label: 'Orders',
          icon: <ShoppingBag size={20} />,
        },
        {
          to: '/admin/customers',
          label: 'Customers',
          icon: <Users size={20} />,
        },
        {
          to: '/admin/discounts',
          label: 'Discounts',
          icon: <Percent size={20} />,
        },
        {
          to: '/admin/payments',
          label: 'Payments',
          icon: <CreditCard size={20} />,
        },
      ],
    },
    // {
    //   title: 'Quick Links',
    //   items: [
    //     {
    //       to: '/shop',
    //       label: 'Live Storefront',
    //       icon: <Store size={20} />,
    //     },
    //   ],
    // },
  ];

  const userInitial = user?.name ? user.name.charAt(0).toUpperCase() : (user?.email?.charAt(0).toUpperCase() || 'A');

  return (
    <aside 
      className={`admin-sidebar ${isCollapsed ? 'collapsed' : ''} ${isMobileOpen ? 'mobile-open' : ''}`}
    >
      {/* Brand Header */}
      <div className="admin-sidebar-brand">
        <NavLink 
          to="/admin" 
          className="brand-wrapper" 
          onClick={() => setIsMobileOpen(false)}
        >
          <StoreLogo className="h-14 w-auto object-contain" />
          
        </NavLink>

        <button 
          className="sidebar-collapse-btn hidden-on-mobile"
          onClick={toggleSidebar}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Navigation Sections */}
      <div className="admin-sidebar-nav-container">
        {navSections.map((section, idx) => (
          <div key={idx} className="nav-section">
            {!isCollapsed && (
              <div className="nav-section-title">{section.title}</div>
            )}
            <div className="nav-section-items">
              {section.items.map((item) => {
                const isActive = item.end 
                  ? location.pathname === item.to 
                  : location.pathname.startsWith(item.to);

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={`admin-nav-item ${isActive ? 'active' : ''}`}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => setIsMobileOpen(false)}
                  >
                    <span className="nav-icon">{item.icon}</span>
                    {!isCollapsed && <span className="nav-label">{item.label}</span>}
                    {!isCollapsed && item.badge && (
                      <span className="nav-badge">{item.badge}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Profile & Logout Footer */}
      <div className="admin-sidebar-footer">
        <div className="user-profile-card">
          <div className="user-avatar-pill" title={user?.name || user?.email || 'Admin'}>
            {userInitial}
          </div>
          {!isCollapsed && (
            <div className="user-details">
              <div className="name">{user?.name || 'Admin User'}</div>
              <div className="role">
                <span className="online-dot"></span>
                <span>{user?.role || 'Administrator'}</span>
              </div>
            </div>
          )}
          <button 
            className="sidebar-logout-icon-btn"
            onClick={() => setIsLogoutModalOpen(true)}
            title="Log out"
            aria-label="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>

      {/* Confirmation Modal */}
      <LogoutConfirmModal 
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirm={handleConfirmLogout}
        isLoading={isLoggingOut}
      />
    </aside>
  );
};
