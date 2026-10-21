import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  ShoppingBag, 
  Users, 
  Package, 
  TrendingUp, 
  AlertTriangle, 
  ArrowUpRight,
  Calendar,
  Sparkles
} from 'lucide-react';
import { AdminTable } from '../../components/admin/AdminTable';
import { StatusBadge } from '../../components/admin/StatusBadge';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const AdminDashboardPage: React.FC = () => {
  const [overview, setOverview] = useState({ totalSales: 0, totalOrders: 0, totalCustomers: 0, totalProducts: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        const [overviewRes, ordersRes, topProductsRes, lowStockRes] = await Promise.all([
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_OVERVIEW),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_ORDERS),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_TOP_PRODUCTS),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_LOW_STOCK),
        ]);
        
        setOverview(overviewRes.data);
        setRecentOrders(ordersRes.data);
        setTopProducts(topProductsRes.data);
        setLowStock(lowStockRes.data);
      } catch (err) {
        console.error('Failed to fetch dashboard data', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const orderColumns = [
    { 
      key: 'id', 
      header: 'Order ID', 
      render: (row: any) => (
        <span className="font-mono text-xs font-semibold text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md border border-indigo-500/20">
          #{row.id.toString().padStart(4, '0')}
        </span>
      )
    },
    { 
      key: 'customer', 
      header: 'Customer', 
      render: (row: any) => (
        <span className="font-medium text-slate-200">
          {row.user?.name || row.user?.email || 'Guest'}
        </span>
      )
    },
    { 
      key: 'amount', 
      header: 'Amount', 
      render: (row: any) => (
        <span className="font-semibold text-emerald-400">
          ${Number(row.totalAmount).toFixed(2)}
        </span>
      )
    },
    { 
      key: 'status', 
      header: 'Status', 
      render: (row: any) => <StatusBadge status={row.status} /> 
    },
  ];

  const productColumns = [
    { 
      key: 'name', 
      header: 'Product',
      render: (row: any) => (
        <span className="font-medium text-slate-200">
          {row.name}
        </span>
      )
    },
    { 
      key: 'sold', 
      header: 'Price / Value', 
      render: (row: any) => (
        <span className="text-slate-400 text-sm">
          {row.price ? `$${Number(row.price).toFixed(2)}` : '—'}
        </span>
      )
    }, 
  ];

  const lowStockColumns = [
    { 
      key: 'name', 
      header: 'Product Name',
      render: (row: any) => (
        <span className="font-medium text-slate-200">
          {row.name}
        </span>
      )
    },
    { 
      key: 'stock', 
      header: 'Stock Level', 
      render: (row: any) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full border border-rose-500/20">
          <AlertTriangle size={12} />
          {row.stock} remaining
        </span>
      ) 
    },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-400 gap-3">
        <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
        <span className="text-sm font-medium">Gathering real-time store metrics...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Title & Greeting Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
            Admin Overview
            <span className="p-1 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
              <Sparkles size={18} />
            </span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time performance metrics, transactions, and store activity.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-slate-400 bg-slate-800/80 px-3.5 py-2 rounded-xl border border-white/5 w-fit">
          <Calendar size={14} className="text-indigo-400" />
          <span>Last updated: Just now</span>
        </div>
      </div>
      
      {/* 4 Stat Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Total Sales */}
        <div 
          className="admin-card admin-stat-card"
          style={{ 
            '--stat-accent': '#10b981',
            '--stat-icon-bg': 'rgba(16, 185, 129, 0.12)'
          } as React.CSSProperties}
        >
          <div className="admin-stat-header">
            <div className="admin-stat-icon-box">
              <DollarSign size={20} />
            </div>
            <span className="admin-stat-badge badge-growth">
              <TrendingUp size={12} /> +12.5%
            </span>
          </div>
          <div className="admin-card-title">Total Revenue</div>
          <div className="admin-card-value text-emerald-400">
            ${Number(overview.totalSales || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>

        {/* Total Orders */}
        <div 
          className="admin-card admin-stat-card"
          style={{ 
            '--stat-accent': '#3b82f6',
            '--stat-icon-bg': 'rgba(59, 130, 246, 0.12)'
          } as React.CSSProperties}
        >
          <div className="admin-stat-header">
            <div className="admin-stat-icon-box">
              <ShoppingBag size={20} />
            </div>
            <span className="admin-stat-badge badge-growth">
              <ArrowUpRight size={12} /> Live
            </span>
          </div>
          <div className="admin-card-title">Total Orders</div>
          <div className="admin-card-value text-blue-400">
            {overview.totalOrders}
          </div>
        </div>

        {/* Total Customers */}
        <div 
          className="admin-card admin-stat-card"
          style={{ 
            '--stat-accent': '#8b5cf6',
            '--stat-icon-bg': 'rgba(139, 92, 246, 0.12)'
          } as React.CSSProperties}
        >
          <div className="admin-stat-header">
            <div className="admin-stat-icon-box">
              <Users size={20} />
            </div>
            <span className="admin-stat-badge badge-growth">
              <ArrowUpRight size={12} /> Verified
            </span>
          </div>
          <div className="admin-card-title">Registered Customers</div>
          <div className="admin-card-value text-purple-400">
            {overview.totalCustomers}
          </div>
        </div>

        {/* Total Products */}
        <div 
          className="admin-card admin-stat-card"
          style={{ 
            '--stat-accent': '#f59e0b',
            '--stat-icon-bg': 'rgba(245, 158, 11, 0.12)'
          } as React.CSSProperties}
        >
          <div className="admin-stat-header">
            <div className="admin-stat-icon-box">
              <Package size={20} />
            </div>
            <span className="admin-stat-badge bg-amber-500/10 text-amber-400 border border-amber-500/20">
              Active
            </span>
          </div>
          <div className="admin-card-title">Catalog Products</div>
          <div className="admin-card-value text-amber-400">
            {overview.totalProducts}
          </div>
        </div>
      </div>

      {/* Sales Visual Overview */}
      <div className="admin-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
              Sales Performance
            </h2>
            <p className="text-xs text-slate-400">Monthly breakdown and volume estimation</p>
          </div>
          <div className="flex items-center gap-2 text-xs font-semibold bg-slate-800/60 border border-white/5 px-3 py-1.5 rounded-lg text-slate-300">
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
            Current Period Trend
          </div>
        </div>

        <div className="h-56 flex items-end justify-around gap-2 rounded-xl p-4 bg-slate-900/40 border border-white/5">
          {[45, 75, 35, 95, 55, 115, 85, 145, 105, 160].map((h, i) => (
            <div key={i} className="group relative flex-1 flex flex-col items-center justify-end h-full">
              <div 
                style={{ height: `${(h / 160) * 100}%` }}
                className="w-full max-w-[42px] bg-gradient-to-t from-indigo-600/70 to-indigo-400 rounded-t-md opacity-80 transition-all duration-300 group-hover:opacity-100 group-hover:from-indigo-500 group-hover:to-indigo-300 cursor-pointer shadow-lg shadow-indigo-500/10"
              />
              <div className="absolute -top-9 opacity-0 group-hover:opacity-100 bg-slate-800 border border-white/10 px-2 py-1 rounded-md text-xs font-semibold text-white shadow-xl transition-all duration-200 pointer-events-none whitespace-nowrap z-20">
                ${h * 100}
              </div>
            </div>
          ))}
        </div>
      </div>
      
      {/* 2 Column Table Split: Recent Orders & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="admin-card lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">Recent Orders</h2>
              <p className="text-xs text-slate-400">Latest customer purchases</p>
            </div>
          </div>
          <AdminTable columns={orderColumns} data={recentOrders} keyExtractor={(row) => row.id} />
        </div>
        
        <div className="admin-card">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">Top Products</h2>
              <p className="text-xs text-slate-400">High-demand items</p>
            </div>
          </div>
          <AdminTable columns={productColumns} data={topProducts} keyExtractor={(row) => row.id} />
        </div>
      </div>

      {/* Low Stock Warning Card */}
      <div className="admin-card border border-rose-500/20 bg-rose-950/10">
        <div className="flex items-center gap-2.5 mb-4 text-rose-400">
          <div className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20">
            <AlertTriangle size={18} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-rose-300 tracking-tight">
              Low Stock Alert
            </h2>
            <p className="text-xs text-rose-400/80">Items requiring immediate replenishment</p>
          </div>
        </div>
        <AdminTable columns={lowStockColumns} data={lowStock} keyExtractor={(row) => row.id} />
      </div>
    </div>
  );
};

export default AdminDashboardPage;
