import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useCart } from '../../features/cart/hooks/useCart';
import { ThemeToggleButton } from '../common/ThemeToggleButton';
import { StoreLogo } from '../common/StoreLogo';
import type { Category } from '../../features/products/types/product.types';

interface StorefrontHeaderProps {
  categories?: Category[];
  selectedCategory?: string;
  onSelectCategory?: (catId: string) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  cartCount?: number;
  cartTotal?: number;
}

export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({
  categories = [],
  selectedCategory = 'all',
  onSelectCategory,
  searchQuery = '',
  onSearchChange,
  cartCount,
  cartTotal,
}) => {
  const { user, isAuthenticated } = useAuth();
  const { totalCount: realCartCount, grandTotalUsd: realCartTotal } = useCart();

  const displayCartCount = cartCount !== undefined ? cartCount : realCartCount;
  const displayCartTotal = cartTotal !== undefined ? cartTotal : realCartTotal;

  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-surface/90 backdrop-blur-xl border-b border-outline-variant/40 dark:shadow-[0_4px_24px_rgba(0,0,0,0.5)] light:shadow-sm transition-colors">
      <div className="h-20 max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
        {/* Logo and Nav links */}
        <div className="flex items-center gap-6 shrink-0">
          <Link to="/" className="flex items-center gap-2.5 group">
            <StoreLogo className="h-32 w-auto object-contain group-hover:scale-105 transition-transform" />
          </Link>

          <nav className="hidden xl:flex items-center gap-1.5">
            <Link
              to="/"
              className="px-3 py-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/70 text-sm font-medium transition-all rounded-lg"
            >
              Home
            </Link>
            <Link
              to="/shop"
              className="px-3 py-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/70 text-sm font-medium transition-all rounded-lg"
            >
              Shop
            </Link>
            <Link
              to="/orders"
              className="px-3 py-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/70 text-sm font-medium transition-all rounded-lg"
            >
              Track Order
            </Link>
          </nav>
        </div>

        {/* Global Search Bar */}
        <div className="flex-1 max-w-xl mx-auto hidden md:block">
          <div className="flex items-center h-11 bg-surface-container-lowest/90 border border-outline-variant/50 rounded-xl px-2 shadow-inner focus-within:border-primary transition-colors">
            <select
              value={selectedCategory}
              onChange={(e) => onSelectCategory && onSelectCategory(e.target.value)}
              className="bg-transparent text-on-surface-variant font-sans text-xs font-semibold px-2 py-1 focus:outline-none cursor-pointer border-r border-outline-variant/50 max-w-[130px] truncate"
            >
              <option value="all">
                All Categories
              </option>
              {categories.map((cat) => (
                <option key={cat.id} value={String(cat.id)}>
                  {cat.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange && onSearchChange(e.target.value)}
              placeholder="Search gadgets, audio, smartphones in Cambodia..."
              className="w-full bg-transparent px-3 font-sans text-xs text-on-surface placeholder:text-outline focus:outline-none"
            />
            <button
              type="button"
              className="h-8 w-8 bg-primary-container hover:bg-primary text-on-primary rounded-lg transition-all shrink-0 flex items-center justify-center cursor-pointer shadow-md"
            >
              <span className="material-symbols-outlined text-[18px]">search</span>
            </button>
          </div>
        </div>

        {/* Theme & Wishlist & Cart & User Account */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <ThemeToggleButton variant="icon" />

          <Link
            to="/wishlist"
            className="flex items-center justify-center w-[38px] h-[38px] sm:w-[42px] sm:h-[42px] rounded-xl bg-surface-container border border-rose-500/25 hover:border-rose-500/50 text-on-surface transition-all shadow-[0_0_12px_rgba(244,63,94,0.1)] group"
            title="My Favorites"
          >
            <span className="material-symbols-outlined text-rose-500 dark:text-rose-400 group-hover:scale-110 transition-transform text-[20px]">
              favorite
            </span>
          </Link>

          <Link
            to="/cart"
            className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl bg-surface-container border border-secondary/25 hover:border-secondary/50 text-on-surface transition-all shadow-[0_0_16px_rgba(6,182,212,0.12)] group"
          >
            <div className="relative flex items-center justify-center">
              <span className="material-symbols-outlined text-secondary group-hover:scale-110 transition-transform">
                shopping_bag
              </span>
              <span className="absolute -top-1.5 -right-2 flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-on-secondary text-[10px] font-extrabold shadow-sm">
                {displayCartCount}
              </span>
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-[10px] font-medium text-on-surface-variant">
                {displayCartCount} {displayCartCount === 1 ? 'item' : 'items'}
              </span>
              <span className="font-outfit text-xs font-bold text-secondary leading-none">
                ${displayCartTotal.toFixed(2)}
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2 pl-1">
            {isAuthenticated ? (
              <Link to="/profile" className="block relative rounded-full ring-2 ring-outline-variant/60 hover:ring-primary transition-all">
                <div className="w-8 h-8 rounded-full bg-surface-container-high border border-primary/40 flex items-center justify-center overflow-hidden">
                  <img
                    src={user?.avatarUrl || `https://api.dicebear.com/10.x/lorelei/svg?seed=${encodeURIComponent(user?.fullName || user?.email || 'User')}&size=64`}
                    alt="User Profile"
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-surface shadow-[0_0_8px_rgba(78,222,163,0.8)]"></span>
              </Link>
            ) : (
              <Link
                to="/login"
                className="px-3.5 py-2 rounded-lg bg-surface-container-high hover:bg-surface-container-highest text-on-surface font-sans text-xs font-semibold transition-colors border border-outline-variant/40"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
