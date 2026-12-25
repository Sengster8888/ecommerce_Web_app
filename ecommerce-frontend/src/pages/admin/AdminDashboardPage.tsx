import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign,
  ShoppingBag,
  Users,
  Package,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Sparkles,
  BarChart3
} from 'lucide-react';
import { AdminTable } from '../../components/admin/AdminTable';
import { StatusBadge } from '../../components/admin/StatusBadge';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

interface SalesPoint {
  date: string;
  amount: number;
  ordersCount?: number;
}

const AdminDashboardPage: React.FC = () => {
  const [overview, setOverview] = useState({ totalSales: 0, totalOrders: 0, totalCustomers: 0, totalProducts: 0 });
  const [recentOrders, setRecentOrders] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [lowStock, setLowStock] = useState([]);
  const [salesSeries, setSalesSeries] = useState<SalesPoint[]>([]);
  const [chartDays, setChartDays] = useState<7 | 30>(7);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setIsLoading(true);
        const [overviewRes, ordersRes, topProductsRes, lowStockRes, salesRes] = await Promise.all([
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_OVERVIEW),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_ORDERS),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_TOP_PRODUCTS),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_LOW_STOCK),
          apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_SALES, { params: { days: 7 } }),
        ]);

        setOverview(overviewRes.data);
        setRecentOrders(ordersRes.data);
        setTopProducts(topProductsRes.data);
        setLowStock(lowStockRes.data);
        setSalesSeries(Array.isArray(salesRes.data) ? salesRes.data : []);
      } catch (err) {
        console.error('Failed to fetch dashboard data', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchDashboardData();
  }, []);

  const handleChangeChartWindow = async (days: 7 | 30) => {
    setChartDays(days);
    try {
      const res = await apiClient.get(ENDPOINTS.ADMIN.DASHBOARD_SALES, { params: { days } });
      setSalesSeries(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to load sales chart', err);
    }
  };

  const orderColumns = [
    {
      key: 'id',
      header: 'Order ID',
      render: (row: any) => (
        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2.5 py-1 rounded-md border border-indigo-500/20">
          #{row.id.toString().padStart(4, '0')}
        </span>
      )
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (row: any) => (
        <span className="font-medium text-slate-900 dark:text-slate-200">
          {row.user?.name || row.user?.email || 'Guest'}
        </span>
      )
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row: any) => (
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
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
        <div>
          <div className="font-medium text-slate-900 dark:text-slate-200">{row.name}</div>
          <div className="text-xs text-slate-500">${Number(row.price || 0).toFixed(2)}</div>
        </div>
      )
    },
    {
      key: 'sold',
      header: 'Sold / Revenue',
      render: (row: any) => (
        <div className="text-right">
          <div className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            ${Number(row.totalRevenue ?? 0).toFixed(2)}
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            {row.unitsSold ?? 0} sold
          </div>
        </div>
      )
    },
  ];

  const lowStockColumns = [
    {
      key: 'name',
      header: 'Product Name',
      render: (row: any) => (
        <span className="font-medium text-slate-900 dark:text-slate-200">
          {row.name}
        </span>
      )
    },
    {
      key: 'stock',
      header: 'Stock Level',
      render: (row: any) => (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded-full border border-rose-500/20">
          <AlertTriangle size={12} />
          {row.stock} remaining
        </span>
      )
    },
  ];

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-600 dark:text-slate-400 gap-3">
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
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            Admin Overview
            <span className="p-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
              <Sparkles size={18} />
            </span>
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Real-time performance metrics, transactions, and store activity.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-200/70 dark:bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-300/60 dark:border-white/5 w-fit">
          <Calendar size={14} className="text-indigo-600 dark:text-indigo-400" />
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
          <div className="admin-card-value text-emerald-600 dark:text-emerald-400">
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
          <div className="admin-card-value text-blue-600 dark:text-blue-400">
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
          <div className="admin-card-value text-purple-600 dark:text-purple-400">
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
            <span className="admin-stat-badge bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
              Active
            </span>
          </div>
          <div className="admin-card-title">Catalog Products</div>
          <div className="admin-card-value text-amber-600 dark:text-amber-400">
            {overview.totalProducts}
          </div>
        </div>
      </div>


      {/* Live Sales Revenue Chart */}
      <div className="admin-card">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              <BarChart3 size={18} className="text-indigo-600 dark:text-indigo-400" />
              Sales Performance
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Daily revenue over the last {chartDays} days (excluding cancelled/rejected orders)
            </p>
          </div>
          <div className="flex items-center gap-2">
            {([7, 30] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => handleChangeChartWindow(days)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  chartDays === days
                    ? 'bg-indigo-600 dark:bg-indigo-500 text-white'
                    : 'bg-slate-200/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-white/5 hover:bg-slate-300/80 dark:hover:bg-slate-700/70'
                }`}
              >
                Last {days}d
              </button>
            ))}
          </div>
        </div>

        {(() => {
          const maxAmount = Math.max(...salesSeries.map((s) => s.amount), 1);
          const totalPeriodRevenue = salesSeries.reduce((sum, s) => sum + s.amount, 0);
          return (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 px-1">
                <span>
                  Period Total:{' '}
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    ${totalPeriodRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </strong>
                </span>
                <span>Peak Day: ${maxAmount.toFixed(2)}</span>
              </div>
              <div className="h-56 flex items-end justify-between gap-1.5 rounded-xl p-4 bg-slate-100/80 dark:bg-slate-900/50 border border-slate-200 dark:border-white/5">
                {salesSeries.map((point) => {
                  const pct = point.amount > 0 ? Math.max(6, (point.amount / maxAmount) * 100) : 2;
                  const shortLabel = point.date.slice(5);
                  return (
                    <div
                      key={point.date}
                      className="group relative flex-1 flex flex-col items-center justify-end h-full min-w-0"
                    >
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full max-w-[38px] rounded-t-md transition-all duration-300 ${
                          point.amount > 0
                            ? 'bg-gradient-to-t from-indigo-600/80 to-indigo-400 opacity-85 group-hover:opacity-100 cursor-pointer shadow-lg shadow-indigo-500/10'
                            : 'bg-slate-300/80 dark:bg-slate-800/80'
                        }`}
                      />
                      <div className="absolute -top-11 opacity-0 group-hover:opacity-100 bg-slate-900 dark:bg-slate-800 border border-white/10 px-2.5 py-1 rounded-md text-[11px] font-semibold text-white shadow-xl transition-all duration-150 pointer-events-none whitespace-nowrap z-20">
                        <div>{point.date}: ${point.amount.toFixed(2)}</div>
                        <div className="text-slate-300 dark:text-slate-400 font-normal">{point.ordersCount ?? 0} order(s)</div>
                      </div>
                      {(chartDays === 7 || salesSeries.indexOf(point) % 5 === 0) && (
                        <span className="text-[10px] text-slate-600 dark:text-slate-500 mt-2 truncate">{shortLabel}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>

      {/* 2 Column Table Split: Recent Orders & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="admin-card lg:col-span-2">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Recent Orders</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">Latest customer purchases</p>
            </div>
          </div>
          <AdminTable columns={orderColumns} data={recentOrders} keyExtractor={(row) => row.id} />
        </div>

        <div className="admin-card">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">Top Products</h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">High-demand items</p>
            </div>
          </div>
          <AdminTable columns={productColumns} data={topProducts} keyExtractor={(row) => row.id} />
        </div>
      </div>

      {/* Low Stock Warning Card */}
      <div className="admin-card border border-rose-500/25 bg-rose-50/70 dark:bg-rose-950/10">
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
            <div className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-rose-700 dark:text-rose-300 tracking-tight">
                Low Stock Alert
              </h2>
              <p className="text-xs text-rose-600/80 dark:text-rose-400/80">Items requiring immediate replenishment</p>
            </div>
          </div>
          <Link
            to="/admin/inventory"
            className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200 bg-indigo-500/10 border border-indigo-500/20 px-3 py-1.5 rounded-lg transition"
          >
            Manage Inventory →
          </Link>
        </div>
        <AdminTable columns={lowStockColumns} data={lowStock} keyExtractor={(row) => row.id} />
      </div>
    </div>
  );
};

export default AdminDashboardPage;
