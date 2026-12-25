import React, { useState, useEffect } from 'react';
import { 
  Percent, 
  Tag, 
  Plus, 
  Trash2, 
  Edit2, 
  Search, 
  Calendar, 
  CheckCircle2, 
  XCircle, 
  DollarSign, 
  X
} from 'lucide-react';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

interface DiscountItem {
  id: string;
  name: string;
  description?: string | null;
  type: 'PERCENTAGE' | 'FIXED_AMOUNT';
  scope: 'ALL_PRODUCTS' | 'SPECIFIC_PRODUCTS' | 'CATEGORY' | 'PROMO_CODE';
  value: number;
  maxDiscountAmount?: number | null;
  minimumOrderAmount: number;
  code?: string | null;
  startDate: string;
  endDate: string;
  usageLimit?: number | null;
  usageCount: number;
  usageLimitPerUser?: number | null;
  isActive: boolean;
  createdAt: string;
  discountProducts?: Array<{ productId: string; product?: { name: string; price: number } }>;
  discountCategories?: Array<{ categoryId: string; category?: { name: string } }>;
}

export const AdminDiscountsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'discounts' | 'promo-codes'>('discounts');
  const [discounts, setDiscounts] = useState<DiscountItem[]>([]);
  const [promoCodes, setPromoCodes] = useState<DiscountItem[]>([]);
  const [allProducts, setAllProducts] = useState<Array<{ id: string; name: string; price?: number }>>([]);
  const [allCategories, setAllCategories] = useState<Array<{ id: string; name: string }>>([]);
  const [targetSearch, setTargetSearch] = useState<string>('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    type: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED_AMOUNT',
    scope: 'ALL_PRODUCTS' as 'ALL_PRODUCTS' | 'SPECIFIC_PRODUCTS' | 'CATEGORY' | 'PROMO_CODE',
    value: 10,
    maxDiscountAmount: '',
    minimumOrderAmount: 0,
    code: '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    usageLimit: '',
    usageLimitPerUser: '1',
    isActive: true,
  });

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [discountsRes, promoCodesRes, productsRes, categoriesRes] = await Promise.all([
        apiClient.get(ENDPOINTS.ADMIN.DISCOUNTS),
        apiClient.get(ENDPOINTS.ADMIN.PROMO_CODES),
        apiClient.get(ENDPOINTS.ADMIN.PRODUCTS).catch(() => ({ data: [] })),
        apiClient.get(ENDPOINTS.ADMIN.CATEGORIES).catch(() => ({ data: [] })),
      ]);
      setDiscounts(Array.isArray(discountsRes.data) ? discountsRes.data : []);
      setPromoCodes(Array.isArray(promoCodesRes.data) ? promoCodesRes.data : []);

      const prodList = Array.isArray(productsRes.data)
        ? productsRes.data
        : productsRes.data?.data || productsRes.data?.products || [];
      setAllProducts(
        prodList.map((p: any) => ({
          id: String(p.id),
          name: p.name,
          price: p.price !== undefined ? Number(p.price) : undefined,
        })),
      );

      const catList = Array.isArray(categoriesRes.data)
        ? categoriesRes.data
        : categoriesRes.data?.data || categoriesRes.data?.categories || [];
      setAllCategories(
        catList.map((c: any) => ({
          id: String(c.id),
          name: c.name,
        })),
      );
    } catch (err) {
      console.error('Failed to load discounts data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const openCreateModal = (scopeDefault?: 'ALL_PRODUCTS' | 'PROMO_CODE') => {
    setEditingId(null);
    const isPromo = activeTab === 'promo-codes' || scopeDefault === 'PROMO_CODE';
    setFormData({
      name: '',
      description: '',
      type: 'PERCENTAGE',
      scope: isPromo ? 'PROMO_CODE' : 'ALL_PRODUCTS',
      value: 10,
      maxDiscountAmount: '',
      minimumOrderAmount: 0,
      code: isPromo ? 'SAVE10' : '',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      usageLimit: '',
      usageLimitPerUser: '1',
      isActive: true,
    });
    setSelectedProductIds([]);
    setSelectedCategoryIds([]);
    setTargetSearch('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: DiscountItem) => {
    setEditingId(item.id);
    setFormData({
      name: item.name,
      description: item.description || '',
      type: item.type,
      scope: item.scope,
      value: item.value,
      maxDiscountAmount: item.maxDiscountAmount ? String(item.maxDiscountAmount) : '',
      minimumOrderAmount: item.minimumOrderAmount || 0,
      code: item.code || '',
      startDate: item.startDate ? item.startDate.split('T')[0] : '',
      endDate: item.endDate ? item.endDate.split('T')[0] : '',
      usageLimit: item.usageLimit !== undefined && item.usageLimit !== null ? String(item.usageLimit) : '',
      usageLimitPerUser: item.usageLimitPerUser !== undefined && item.usageLimitPerUser !== null ? String(item.usageLimitPerUser) : '1',
      isActive: item.isActive,
    });
    setSelectedProductIds(item.discountProducts?.map((dp) => String(dp.productId)) || []);
    setSelectedCategoryIds(item.discountCategories?.map((dc) => String(dc.categoryId)) || []);
    setTargetSearch('');
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string, isPromo: boolean) => {
    if (!window.confirm('Are you sure you want to delete this discount / promo code?')) return;
    try {
      if (isPromo) {
        await apiClient.delete(ENDPOINTS.ADMIN.PROMO_CODE_DETAIL(id));
      } else {
        await apiClient.delete(ENDPOINTS.ADMIN.DISCOUNT_DETAIL(id));
      }
      fetchData();
    } catch (err: any) {
      console.error('Failed to delete discount', err);
      alert(err.response?.data?.message || 'Failed to delete. It might be linked to completed orders.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      const isPromoTarget = formData.scope === 'PROMO_CODE' || !!formData.code;

      const payload: any = {
        name: formData.name,
        description: formData.description || undefined,
        type: formData.type,
        scope: formData.scope,
        value: Number(formData.value),
        minimumOrderAmount: Number(formData.minimumOrderAmount || 0),
        startDate: new Date(formData.startDate).toISOString(),
        endDate: new Date(formData.endDate).toISOString(),
        isActive: formData.isActive,
      };

      if (formData.maxDiscountAmount) {
        payload.maxDiscountAmount = Number(formData.maxDiscountAmount);
      } else {
        payload.maxDiscountAmount = null;
      }

      if (formData.usageLimit) {
        payload.usageLimit = parseInt(formData.usageLimit, 10);
      } else {
        payload.usageLimit = null;
      }

      if (formData.usageLimitPerUser) {
        payload.usageLimitPerUser = parseInt(formData.usageLimitPerUser, 10);
      } else {
        payload.usageLimitPerUser = null;
      }

      if (isPromoTarget || formData.code) {
        payload.code = formData.code.trim().toUpperCase();
      }

      if (formData.scope === 'SPECIFIC_PRODUCTS') {
        if (selectedProductIds.length === 0) {
          alert('Please select at least one product for this discount.');
          setIsSaving(false);
          return;
        }
        payload.productIds = selectedProductIds;
      } else if (formData.scope === 'CATEGORY') {
        if (selectedCategoryIds.length === 0) {
          alert('Please select at least one category for this discount.');
          setIsSaving(false);
          return;
        }
        payload.categoryIds = selectedCategoryIds;
      }

      if (editingId) {
        if (isPromoTarget && activeTab === 'promo-codes') {
          await apiClient.patch(ENDPOINTS.ADMIN.PROMO_CODE_DETAIL(editingId), payload);
        } else {
          await apiClient.patch(ENDPOINTS.ADMIN.DISCOUNT_DETAIL(editingId), payload);
        }
      } else {
        if (isPromoTarget && activeTab === 'promo-codes') {
          await apiClient.post(ENDPOINTS.ADMIN.PROMO_CODES, payload);
        } else {
          await apiClient.post(ENDPOINTS.ADMIN.DISCOUNTS, payload);
        }
      }

      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      console.error('Failed to save discount', err);
      alert(err.response?.data?.message || 'Failed to save discount. Please check inputs.');
    } finally {
      setIsSaving(false);
    }
  };

  const displayedList = activeTab === 'discounts' ? discounts : promoCodes;

  const filteredItems = displayedList.filter(item => {
    const matchesSearch = 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.code && item.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesSearch;
  });

  return (
    <div className="admin-discounts-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: 'var(--admin-text)', letterSpacing: '-0.02em' }}>
            Discounts & Promo Codes
          </h1>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>
            Configure store-wide promotions, tiered percentage savings, and redeemable coupon codes.
          </p>
        </div>

        <button 
          onClick={() => openCreateModal()}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.7rem 1.25rem',
            background: 'var(--admin-primary)',
            color: '#fff',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: 600,
            boxShadow: '0 4px 12px var(--admin-primary-glow)',
            transition: 'all 0.2s ease',
          }}
        >
          <Plus size={16} />
          {activeTab === 'discounts' ? 'New Discount Rule' : 'New Promo Code'}
        </button>
      </div>

      {/* Tabs Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        borderBottom: '1px solid var(--admin-border)',
        paddingBottom: '0.75rem',
      }}>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            onClick={() => setActiveTab('discounts')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 1.1rem',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'discounts' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === 'discounts' ? 'var(--admin-primary)' : 'var(--admin-text-muted)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.9rem',
              transition: 'all 0.15s ease',
            }}
          >
            <Percent size={17} />
            Automatic / Store Discounts
            <span style={{
              background: activeTab === 'discounts' ? 'var(--admin-primary)' : 'var(--admin-surface-active)',
              color: activeTab === 'discounts' ? '#fff' : 'var(--admin-text)',
              fontSize: '0.75rem',
              padding: '0.1rem 0.5rem',
              borderRadius: '999px',
            }}>
              {discounts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('promo-codes')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              padding: '0.6rem 1.1rem',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === 'promo-codes' ? 'rgba(99, 102, 241, 0.15)' : 'transparent',
              color: activeTab === 'promo-codes' ? 'var(--admin-primary)' : 'var(--admin-text-muted)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '0.9rem',
              transition: 'all 0.15s ease',
            }}
          >
            <Tag size={17} />
            Coupon & Promo Codes
            <span style={{
              background: activeTab === 'promo-codes' ? 'var(--admin-primary)' : 'var(--admin-surface-active)',
              color: activeTab === 'promo-codes' ? '#fff' : 'var(--admin-text)',
              fontSize: '0.75rem',
              padding: '0.1rem 0.5rem',
              borderRadius: '999px',
            }}>
              {promoCodes.length}
            </span>
          </button>
        </div>

        {/* Search */}
        <div style={{ position: 'relative', width: '280px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--admin-text-muted)' }} />
          <input
            type="text"
            placeholder="Search by title or coupon code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.5rem 0.75rem 0.5rem 2rem',
              backgroundColor: 'var(--admin-surface)',
              border: '1px solid var(--admin-border)',
              borderRadius: '8px',
              color: 'var(--admin-text)',
              fontSize: '0.85rem',
              outline: 'none',
            }}
          />
        </div>
      </div>

      {/* Main Table Content */}
      <div className="admin-card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--admin-border)', borderRadius: '12px', background: 'var(--admin-card-bg)' }}>
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Discount / Title</th>
                <th>Type & Value</th>
                <th>Scope</th>
                {activeTab === 'promo-codes' && <th>Code</th>}
                <th>Validity Period</th>
                <th>Usage / Limit</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--admin-text-muted)' }}>
                    Loading discounts...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--admin-text-muted)' }}>
                    No {activeTab === 'discounts' ? 'discounts' : 'promo codes'} found.
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => {
                  const isExpired = new Date(item.endDate) < new Date();
                  const startDateFormatted = new Date(item.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
                  const endDateFormatted = new Date(item.endDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

                  return (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <strong style={{ color: 'var(--admin-text)', fontSize: '0.92rem' }}>{item.name}</strong>
                          {item.description && (
                            <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.78rem', marginTop: '0.15rem' }}>
                              {item.description}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700, color: '#10b981', fontSize: '0.95rem' }}>
                          {item.type === 'PERCENTAGE' ? (
                            <>
                              <Percent size={15} />
                              {item.value}% OFF
                            </>
                          ) : (
                            <>
                              <DollarSign size={15} />
                              ${item.value.toFixed(2)} OFF
                            </>
                          )}
                        </div>
                        {item.minimumOrderAmount > 0 && (
                          <div style={{ fontSize: '0.72rem', color: 'var(--admin-text-muted)', marginTop: '0.15rem' }}>
                            Min spend: ${item.minimumOrderAmount}
                          </div>
                        )}
                      </td>

                      <td>
                        <span style={{
                          padding: '0.2rem 0.55rem',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          background: 'rgba(99, 102, 241, 0.12)',
                          color: 'var(--admin-primary)',
                          border: '1px solid rgba(99, 102, 241, 0.25)',
                        }}>
                          {item.scope.replace('_', ' ')}
                        </span>
                      </td>

                      {activeTab === 'promo-codes' && (
                        <td>
                          {item.code ? (
                            <div style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.4rem',
                              fontFamily: 'monospace',
                              fontWeight: 700,
                              background: 'rgba(245, 158, 11, 0.12)',
                              color: '#d97706',
                              border: '1px dashed rgba(245, 158, 11, 0.4)',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '6px',
                              letterSpacing: '0.05em',
                            }}>
                              <Tag size={13} />
                              {item.code}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--admin-text-muted)' }}>—</span>
                          )}
                        </td>
                      )}

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.15rem', fontSize: '0.8rem', color: 'var(--admin-text)' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <Calendar size={12} style={{ color: 'var(--admin-text-muted)' }} />
                            {startDateFormatted} – {endDateFormatted}
                          </span>
                          {isExpired && (
                            <span style={{ color: '#ef4444', fontSize: '0.72rem', fontWeight: 600 }}>Expired</span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{ fontSize: '0.85rem', color: 'var(--admin-text)' }}>
                          <strong>{item.usageCount}</strong>
                          <span style={{ color: 'var(--admin-text-muted)' }}> / {item.usageLimit ?? '∞'}</span>
                        </div>
                      </td>

                      <td>
                        {item.isActive && !isExpired ? (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '999px',
                            background: 'rgba(16, 185, 129, 0.12)',
                            color: '#10b981',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            <CheckCircle2 size={12} /> Active
                          </span>
                        ) : (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '999px',
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#ef4444',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            <XCircle size={12} /> Inactive
                          </span>
                        )}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                          <button
                            onClick={() => openEditModal(item)}
                            style={{
                              padding: '0.35rem 0.65rem',
                              background: 'var(--admin-surface-hover)',
                              color: 'var(--admin-text)',
                              border: '1px solid var(--admin-border)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              fontSize: '0.8rem',
                            }}
                          >
                            <Edit2 size={13} /> Edit
                          </button>

                          <button
                            onClick={() => handleDelete(item.id, activeTab === 'promo-codes')}
                            style={{
                              padding: '0.35rem 0.65rem',
                              background: 'rgba(239, 68, 68, 0.15)',
                              color: '#ef4444',
                              border: '1px solid rgba(239, 68, 68, 0.25)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              fontSize: '0.8rem',
                            }}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(0,0,0,0.75)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
          backdropFilter: 'blur(6px)',
          padding: '1rem',
        }}>
          <div style={{
            background: 'var(--admin-surface)',
            border: '1px solid var(--admin-border)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '580px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          }}>
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--admin-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                {formData.scope === 'PROMO_CODE' ? <Tag size={20} style={{ color: 'var(--admin-primary)' }} /> : <Percent size={20} style={{ color: 'var(--admin-primary)' }} />}
                <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--admin-text)', fontWeight: 700 }}>
                  {editingId ? 'Edit Discount / Promo' : 'Create Discount / Promo'}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                style={{ background: 'transparent', border: 'none', color: 'var(--admin-text-muted)', cursor: 'pointer', padding: '0.25rem' }}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                  Campaign / Discount Name *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Khmer New Year 20% Off"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    backgroundColor: 'var(--admin-bg)',
                    border: '1px solid var(--admin-border)',
                    color: 'var(--admin-text)',
                    fontSize: '0.875rem',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief description of the promotional offer..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    backgroundColor: 'var(--admin-bg)',
                    border: '1px solid var(--admin-border)',
                    color: 'var(--admin-text)',
                    fontSize: '0.875rem',
                    outline: 'none',
                  }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Discount Type *
                  </label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as any })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_AMOUNT">Fixed Amount ($)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Discount Scope *
                  </label>
                  <select
                    value={formData.scope}
                    onChange={(e) => setFormData({ ...formData, scope: e.target.value as any })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  >
                    <option value="ALL_PRODUCTS">All Products (Automatic)</option>
                    <option value="SPECIFIC_PRODUCTS">Specific Products</option>
                    <option value="CATEGORY">Specific Categories</option>
                    <option value="PROMO_CODE">Promo / Coupon Code</option>
                  </select>
                </div>
              </div>

              {(formData.scope === 'SPECIFIC_PRODUCTS' || formData.scope === 'CATEGORY') && (
                <div style={{
                  padding: '0.85rem',
                  borderRadius: '10px',
                  backgroundColor: 'var(--admin-bg)',
                  border: '1px solid var(--admin-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ color: 'var(--admin-text)', fontSize: '0.85rem', fontWeight: 600 }}>
                      {formData.scope === 'SPECIFIC_PRODUCTS'
                        ? `Select Target Products (${selectedProductIds.length} selected) *`
                        : `Select Target Categories (${selectedCategoryIds.length} selected) *`}
                    </label>
                    <input
                      type="text"
                      placeholder="Filter list..."
                      value={targetSearch}
                      onChange={(e) => setTargetSearch(e.target.value)}
                      style={{
                        padding: '0.35rem 0.6rem',
                        borderRadius: '6px',
                        backgroundColor: 'var(--admin-surface)',
                        border: '1px solid var(--admin-border)',
                        color: 'var(--admin-text)',
                        fontSize: '0.78rem',
                        outline: 'none',
                      }}
                    />
                  </div>
                  <div style={{
                    maxHeight: '160px',
                    overflowY: 'auto',
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))',
                    gap: '0.45rem',
                  }}>
                    {formData.scope === 'SPECIFIC_PRODUCTS'
                      ? allProducts
                          .filter((p) => p.name.toLowerCase().includes(targetSearch.toLowerCase()))
                          .map((p) => {
                            const checked = selectedProductIds.includes(p.id);
                            return (
                              <label
                                key={p.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  padding: '0.4rem 0.55rem',
                                  borderRadius: '6px',
                                  backgroundColor: checked ? 'rgba(99, 102, 241, 0.16)' : 'var(--admin-surface)',
                                  border: checked ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid var(--admin-border)',
                                  cursor: 'pointer',
                                  fontSize: '0.8rem',
                                  color: 'var(--admin-text)',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedProductIds((prev) =>
                                      checked ? prev.filter((id) => id !== p.id) : [...prev, p.id],
                                    )
                                  }
                                />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {p.name}
                                </span>
                              </label>
                            );
                          })
                      : allCategories
                          .filter((c) => c.name.toLowerCase().includes(targetSearch.toLowerCase()))
                          .map((c) => {
                            const checked = selectedCategoryIds.includes(c.id);
                            return (
                              <label
                                key={c.id}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '0.5rem',
                                  padding: '0.4rem 0.55rem',
                                  borderRadius: '6px',
                                  backgroundColor: checked ? 'rgba(99, 102, 241, 0.16)' : 'var(--admin-surface)',
                                  border: checked ? '1px solid rgba(99, 102, 241, 0.45)' : '1px solid var(--admin-border)',
                                  cursor: 'pointer',
                                  fontSize: '0.8rem',
                                  color: 'var(--admin-text)',
                                }}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedCategoryIds((prev) =>
                                      checked ? prev.filter((id) => id !== c.id) : [...prev, c.id],
                                    )
                                  }
                                />
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {c.name}
                                </span>
                              </label>
                            );
                          })}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Value ({formData.type === 'PERCENTAGE' ? '%' : '$'}) *
                  </label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) || 0 })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Promo Code (Uppercase) {formData.scope === 'PROMO_CODE' ? '*' : ''}
                  </label>
                  <input
                    type="text"
                    required={formData.scope === 'PROMO_CODE'}
                    placeholder="e.g. WELCOME20"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: '#fbbf24',
                      fontWeight: 600,
                      fontFamily: 'monospace',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Min. Order Amount ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.minimumOrderAmount}
                    onChange={(e) => setFormData({ ...formData, minimumOrderAmount: parseFloat(e.target.value) || 0 })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Max Discount Cap ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Optional ceiling (e.g. 50)"
                    value={formData.maxDiscountAmount}
                    onChange={(e) => setFormData({ ...formData, maxDiscountAmount: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Start Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    End Date *
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.endDate}
                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Total Usage Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Leave blank for unlimited"
                    value={formData.usageLimit}
                    onChange={(e) => setFormData({ ...formData, usageLimit: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', marginBottom: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>
                    Per User Usage Limit
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="e.g. 1"
                    value={formData.usageLimitPerUser}
                    onChange={(e) => setFormData({ ...formData, usageLimitPerUser: e.target.value })}
                    style={{
                      width: '100%',
                      padding: '0.65rem 0.85rem',
                      borderRadius: '8px',
                      backgroundColor: 'var(--admin-bg)',
                      border: '1px solid var(--admin-border)',
                      color: 'var(--admin-text)',
                      fontSize: '0.875rem',
                      outline: 'none',
                    }}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginTop: '0.25rem' }}>
                <input
                  type="checkbox"
                  id="isActive"
                  checked={formData.isActive}
                  onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                  style={{ width: '18px', height: '18px', accentColor: 'var(--admin-primary)', cursor: 'pointer' }}
                />
                <label htmlFor="isActive" style={{ color: 'var(--admin-text)', fontSize: '0.875rem', cursor: 'pointer' }}>
                  Enable this discount rule immediately
                </label>
              </div>

              <div style={{
                display: 'flex',
                justifyContent: 'flex-end',
                gap: '0.75rem',
                borderTop: '1px solid var(--admin-border)',
                paddingTop: '1.25rem',
                marginTop: '0.5rem',
              }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  style={{
                    padding: '0.65rem 1.25rem',
                    borderRadius: '8px',
                    background: 'transparent',
                    border: '1px solid var(--admin-border)',
                    color: 'var(--admin-text-muted)',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                  }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  style={{
                    padding: '0.65rem 1.5rem',
                    borderRadius: '8px',
                    background: 'var(--admin-primary)',
                    color: '#fff',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: 600,
                  }}
                >
                  {isSaving ? 'Saving...' : editingId ? 'Update Promotion' : 'Create Promotion'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDiscountsPage;
