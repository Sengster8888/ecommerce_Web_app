import React, { useState, useEffect, useCallback } from 'react';
import {
  Boxes,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Search,
  RefreshCw,
  SlidersHorizontal,
  X,
  Save,
} from 'lucide-react';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

interface InventoryVariant {
  id: string;
  color?: string | null;
  size?: string | null;
  stock: number;
  isLowStock: boolean;
  isOutOfStock: boolean;
}

interface InventoryItem {
  id: string;
  name: string;
  slug: string;
  price: number;
  stock: number;
  status: string;
  stockHealth: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  category: { id: string; name: string } | null;
  imageUrl: string | null;
  variants: InventoryVariant[];
  updatedAt: string;
}

interface InventorySummary {
  totalProducts: number;
  inStockCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalUnits: number;
  threshold: number;
}

export const AdminInventoryPage: React.FC = () => {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    totalProducts: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    totalUnits: 0,
    threshold: 5,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [healthFilter, setHealthFilter] = useState<'ALL' | 'LOW_STOCK' | 'OUT_OF_STOCK' | 'IN_STOCK'>('ALL');

  // Stock Adjust Modal
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [editStock, setEditStock] = useState<number>(0);
  const [editVariants, setEditVariants] = useState<Array<{ id: string; color?: string | null; size?: string | null; stock: number }>>([]);
  const [isSaving, setIsSaving] = useState(false);

  const fetchInventory = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get(ENDPOINTS.ADMIN.INVENTORY);
      if (res.data?.items) {
        setItems(res.data.items);
        if (res.data.summary) setSummary(res.data.summary);
      } else if (Array.isArray(res.data)) {
        setItems(res.data);
      }
    } catch (err) {
      console.error('Failed to fetch inventory:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  const openRestockModal = (item: InventoryItem) => {
    setEditingItem(item);
    setEditStock(item.stock);
    setEditVariants(
      item.variants.map((v) => ({
        id: v.id,
        color: v.color,
        size: v.size,
        stock: v.stock,
      })),
    );
  };

  const handleVariantStockChange = (variantId: string, value: number) => {
    const safeVal = Math.max(0, Number.isNaN(value) ? 0 : Math.floor(value));
    const next = editVariants.map((v) => (v.id === variantId ? { ...v, stock: safeVal } : v));
    setEditVariants(next);
    if (next.length > 0) {
      setEditStock(next.reduce((sum, v) => sum + v.stock, 0));
    }
  };

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    try {
      setIsSaving(true);
      const payload: any =
        editVariants.length > 0
          ? {
              stock: editStock,
              variants: editVariants.map((v) => ({ id: v.id, stock: v.stock })),
            }
          : { stock: editStock };

      await apiClient.patch(ENDPOINTS.ADMIN.INVENTORY_STOCK(editingItem.id), payload);
      setEditingItem(null);
      await fetchInventory();
    } catch (err: any) {
      console.error('Failed to update stock:', err);
      alert(err.response?.data?.message || 'Failed to update stock levels.');
    } finally {
      setIsSaving(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.category?.name && item.category.name.toLowerCase().includes(searchQuery.toLowerCase()));
    if (!matchesSearch) return false;
    if (healthFilter !== 'ALL' && item.stockHealth !== healthFilter) return false;
    return true;
  });

  const renderHealthBadge = (health: InventoryItem['stockHealth']) => {
    if (health === 'OUT_OF_STOCK') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
          <XCircle size={12} /> Out of Stock
        </span>
      );
    }
    if (health === 'LOW_STOCK') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
          <AlertTriangle size={12} /> Low Stock
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
        <CheckCircle2 size={12} /> Healthy
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Boxes size={24} className="text-indigo-600 dark:text-indigo-400" />
            Inventory & Stock Control
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Monitor product and variant inventory levels, catch low-stock items, and restock quickly.
          </p>
        </div>

        <button
          onClick={fetchInventory}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-200/80 dark:bg-slate-800/80 border border-slate-300/60 dark:border-white/10 text-slate-800 dark:text-slate-200 text-sm font-medium hover:bg-slate-300/80 dark:hover:bg-slate-700/80 transition cursor-pointer w-fit"
        >
          <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="admin-card">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">Total Products</div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white mt-2">{summary.totalProducts}</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">{summary.totalUnits.toLocaleString()} total units in stock</div>
        </div>
        <div className="admin-card border border-emerald-500/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Healthy Stock</div>
          <div className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">{summary.inStockCount}</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Above threshold ({summary.threshold} units)</div>
        </div>
        <div className="admin-card border border-amber-500/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">Low Stock Alerts</div>
          <div className="text-2xl font-extrabold text-amber-600 dark:text-amber-400 mt-2">{summary.lowStockCount}</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Product or variant ≤ {summary.threshold} units</div>
        </div>
        <div className="admin-card border border-rose-500/20">
          <div className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">Out of Stock</div>
          <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 mt-2">{summary.outOfStockCount}</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">Requires immediate restock</div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="admin-card flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by product name or category..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900/70 border border-slate-300/70 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(['ALL', 'LOW_STOCK', 'OUT_OF_STOCK', 'IN_STOCK'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setHealthFilter(tab)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                healthFilter === tab
                  ? 'bg-indigo-600 dark:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                  : 'bg-slate-200/80 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-white/5 hover:bg-slate-300/80 dark:hover:bg-slate-700/70'
              }`}
            >
              {tab === 'ALL'
                ? 'All'
                : tab === 'LOW_STOCK'
                  ? 'Low Stock'
                  : tab === 'OUT_OF_STOCK'
                    ? 'Out of Stock'
                    : 'Healthy'}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Table */}
      <div className="admin-card overflow-x-auto">
        {isLoading ? (
          <div className="py-12 text-center text-slate-600 dark:text-slate-400 text-sm">Loading inventory...</div>
        ) : filteredItems.length === 0 ? (
          <div className="py-12 text-center text-slate-600 dark:text-slate-400 text-sm">No matching inventory records found.</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-white/10 text-xs uppercase tracking-wider text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Total Stock</th>
                <th className="py-3 px-4">Variant Breakdown</th>
                <th className="py-3 px-4">Health</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-white/5 text-sm">
              {filteredItems.map((item) => (
                <tr key={item.id} className="hover:bg-slate-100/70 dark:hover:bg-white/[0.02] transition">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-900"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-800 border border-slate-300/60 dark:border-white/10 flex items-center justify-center text-slate-500">
                          <Boxes size={16} />
                        </div>
                      )}
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{item.name}</div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">${item.price.toFixed(2)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{item.category?.name || '—'}</td>
                  <td className="py-3.5 px-4">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">{item.stock}</span>
                  </td>
                  <td className="py-3.5 px-4">
                    {item.variants.length === 0 ? (
                      <span className="text-xs text-slate-500">Single SKU</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5 max-w-sm">
                        {item.variants.map((v) => {
                          const label = [v.color, v.size].filter(Boolean).join(' / ') || 'Default';
                          const colorClass = v.isOutOfStock
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : v.isLowStock
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
                              : 'bg-slate-200/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-300/70 dark:border-white/10';
                          return (
                            <span
                              key={v.id}
                              className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${colorClass}`}
                            >
                              {label}: <strong>{v.stock}</strong>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </td>
                  <td className="py-3.5 px-4">{renderHealthBadge(item.stockHealth)}</td>
                  <td className="py-3.5 px-4 text-right">
                    <button
                      onClick={() => openRestockModal(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25 text-xs font-semibold transition cursor-pointer"
                    >
                      <SlidersHorizontal size={13} />
                      Adjust Stock
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Adjust Stock Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-white/10">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">Adjust Stock</h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">{editingItem.name}</p>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStock} className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-2">
                  Total Product Stock
                </label>
                <input
                  type="number"
                  min={0}
                  value={editStock}
                  onChange={(e) => setEditStock(Math.max(0, parseInt(e.target.value || '0', 10)))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-300/70 dark:border-white/10 text-slate-900 dark:text-white font-mono text-sm focus:outline-none focus:border-indigo-500"
                />
                {editVariants.length > 0 && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                    Automatically synced to the sum of variant stocks when editing variants below.
                  </p>
                )}
              </div>

              {editVariants.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    Variant Stock Levels
                  </div>
                  {editVariants.map((v) => {
                    const label = [v.color, v.size].filter(Boolean).join(' / ') || 'Default Variant';
                    return (
                      <div
                        key={v.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-white/5"
                      >
                        <span className="text-sm text-slate-800 dark:text-slate-200 font-medium">{label}</span>
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => handleVariantStockChange(v.id, parseInt(e.target.value || '0', 10))}
                          className="w-28 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300/70 dark:border-white/10 text-slate-900 dark:text-white font-mono text-sm text-right focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-sm font-medium hover:bg-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-indigo-600 dark:bg-indigo-500 text-white text-sm font-semibold hover:bg-indigo-500 dark:hover:bg-indigo-400 disabled:opacity-50 cursor-pointer"
                >
                  <Save size={15} />
                  {isSaving ? 'Saving...' : 'Save Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminInventoryPage;
