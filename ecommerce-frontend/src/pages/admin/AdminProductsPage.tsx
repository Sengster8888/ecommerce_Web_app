import React, { useState, useEffect } from 'react';
import { AdminTable } from '../../components/admin/AdminTable';
import { StatusBadge } from '../../components/admin/StatusBadge';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const AdminProductsPage: React.FC = () => {
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [formData, setFormData] = useState({
    id: '',
    name: '',
    description: '',
    slug: '',
    price: '',
    stock: '',
    categoryId: '',
    status: 'active',
    imageUrl: '',
    colors: [] as string[],
    sizes: [] as string[],
    variantStocks: {} as Record<string, number>, // key: `${color}-${size}` -> stock
  });

  const [customColorInput, setCustomColorInput] = useState('');
  const [colorPickerVal, setColorPickerVal] = useState('#6366f1');
  const [customSizeInput, setCustomSizeInput] = useState('');

  const PRESET_COLORS = [
    { name: 'Black', hex: '#000000' },
    { name: 'White', hex: '#ffffff' },
    { name: 'Silver', hex: '#94a3b8' },
    { name: 'Midnight Blue', hex: '#1e3a8a' },
    { name: 'Navy', hex: '#0f172a' },
    { name: 'Crimson', hex: '#dc2626' },
    { name: 'Emerald', hex: '#059669' },
    { name: 'Gold', hex: '#d97706' },
    { name: 'Purple', hex: '#7c3aed' },
    { name: 'Rose', hex: '#e11d48' },
  ];

  const PRESET_SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '38', '39', '40', '41', '42', '43', '44', '45', 'One Size'];

  const [file, setFile] = useState<File | null>(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      const [prodRes, catRes] = await Promise.all([
        apiClient.get(ENDPOINTS.ADMIN.PRODUCTS),
        apiClient.get(ENDPOINTS.ADMIN.CATEGORIES)
      ]);
      setProducts(prodRes.data);
      setCategories(catRes.data);
    } catch (err) {
      console.error('Failed to fetch data', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      const reader = new FileReader();
      reader.onload = (event) => {
        setFormData(prev => ({ ...prev, imageUrl: event.target?.result as string }));
      };
      reader.readAsDataURL(selectedFile);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const data = new FormData();
      
      // Build variants list: Supports (color + size), (color only), or (size only)
      const variantsList: { color: string | null; size: string | null; stock: number }[] = [];
      if (formData.colors.length > 0 && formData.sizes.length > 0) {
        formData.colors.forEach(col => {
          formData.sizes.forEach(sz => {
            const key = `${col}:::${sz}`;
            const sVal = formData.variantStocks[key] !== undefined ? formData.variantStocks[key] : (Number(formData.stock) || 0);
            variantsList.push({
              color: col,
              size: sz,
              stock: Number(sVal) || 0,
            });
          });
        });
      } else if (formData.colors.length > 0) {
        // Color only (e.g. phones, accessories)
        formData.colors.forEach(col => {
          const key = `${col}:::NONE`;
          const sVal = formData.variantStocks[key] !== undefined ? formData.variantStocks[key] : (Number(formData.stock) || 0);
          variantsList.push({
            color: col,
            size: null,
            stock: Number(sVal) || 0,
          });
        });
      } else if (formData.sizes.length > 0) {
        // Size only
        formData.sizes.forEach(sz => {
          const key = `NONE:::${sz}`;
          const sVal = formData.variantStocks[key] !== undefined ? formData.variantStocks[key] : (Number(formData.stock) || 0);
          variantsList.push({
            color: null,
            size: sz,
            stock: Number(sVal) || 0,
          });
        });
      }

      data.append('name', formData.name);
      data.append('slug', formData.slug);
      data.append('description', formData.description || '');
      data.append('price', String(formData.price));
      data.append('stock', String(formData.stock || 0));
      if (formData.categoryId) {
        data.append('categoryId', String(formData.categoryId));
      }
      data.append('status', formData.status || 'active');
      data.append('colors', JSON.stringify(formData.colors));
      data.append('sizes', JSON.stringify(formData.sizes));
      data.append('variants', JSON.stringify(variantsList));
      
      if (file) {
        data.append('file', file);
      } else if (formData.imageUrl && !formData.imageUrl.startsWith('data:')) {
        data.append('imageUrl', formData.imageUrl);
      }

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };

      if (formData.id) {
        await apiClient.patch(ENDPOINTS.ADMIN.PRODUCT_DETAIL(formData.id), data, config);
      } else {
        await apiClient.post(ENDPOINTS.ADMIN.PRODUCTS, data, config);
      }
      setIsModalOpen(false);
      fetchData();
    } catch (err: any) {
      console.error('Failed to save product', err);
      const msg = err?.response?.data?.message || 'Failed to save product. Check required fields and unique slug.';
      alert(Array.isArray(msg) ? msg.join(', ') : msg);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;
    try {
      await apiClient.delete(ENDPOINTS.ADMIN.PRODUCT_DETAIL(id));
      fetchData();
    } catch (err: any) {
      console.error('Failed to delete product', err);
      if (err?.response?.status === 409) {
        const shouldDeactivate = window.confirm(
          `${err.response?.data?.message || 'This product is linked to existing orders and cannot be deleted.'}\n\nWould you like to mark it as Inactive (hidden from storefront) instead?`,
        );
        if (shouldDeactivate) {
          try {
            await apiClient.patch(ENDPOINTS.ADMIN.PRODUCT_DETAIL(id), { status: 'inactive' });
            fetchData();
          } catch (deactivateErr: any) {
            alert(deactivateErr?.response?.data?.message || 'Failed to mark product as inactive.');
          }
        }
        return;
      }
      alert(err?.response?.data?.message || 'Failed to delete product.');
    }
  };

  const openModal = (product?: any) => {
    setFile(null);
    setCustomColorInput('');
    setCustomSizeInput('');
    if (product) {
      let productColors: string[] = [];
      if (Array.isArray(product.colors)) {
        productColors = product.colors;
      } else if (typeof product.colors === 'string') {
        try {
          productColors = JSON.parse(product.colors);
        } catch {
          productColors = product.colors.split(',').map((s: string) => s.trim()).filter(Boolean);
        }
      }

      let productSizes: string[] = [];
      if (Array.isArray(product.sizes)) {
        productSizes = product.sizes;
      } else if (typeof product.sizes === 'string') {
        try {
          productSizes = JSON.parse(product.sizes);
        } catch {
          productSizes = product.sizes.split(',').map((s: string) => s.trim()).filter(Boolean);
        }
      }

      // Populate variantStocks map
      const initialVariantStocks: Record<string, number> = {};
      if (Array.isArray(product.variants)) {
        product.variants.forEach((v: any) => {
          const c = v.color || 'NONE';
          const s = v.size || 'NONE';
          initialVariantStocks[`${c}:::${s}`] = Number(v.stock) || 0;
        });
      }

      setFormData({
        id: String(product.id || ''),
        name: product.name || '',
        description: product.description || '',
        slug: product.slug || '',
        price: product.price !== undefined ? String(product.price) : '',
        stock: product.stock !== undefined ? String(product.stock) : '',
        categoryId: product.categoryId !== undefined ? String(product.categoryId) : (categories[0]?.id || ''),
        status: product.status || 'active',
        imageUrl: product.imageUrl || '',
        colors: productColors,
        sizes: productSizes,
        variantStocks: initialVariantStocks,
      });
    } else {
      setFormData({
        id: '',
        name: '',
        description: '',
        slug: '',
        price: '',
        stock: '',
        categoryId: categories[0]?.id || '',
        status: 'active',
        imageUrl: '',
        colors: [],
        sizes: [],
        variantStocks: {},
      });
    }
    setIsModalOpen(true);
  };

  const columns = [
    { key: 'image', header: 'Image', render: (row: any) => row.imageUrl ? <img src={row.imageUrl} alt={row.name} style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }} /> : <div style={{ width: '40px', height: '40px', backgroundColor: 'var(--admin-border)', borderRadius: '4px' }} /> },
    { key: 'name', header: 'Name', render: (row: any) => <strong>{row.name}</strong> },
    { key: 'category', header: 'Category', render: (row: any) => row.category?.name || 'Uncategorized' },
    { key: 'price', header: 'Price', render: (row: any) => `$${row.price}` },
    { key: 'stock', header: 'Stock', render: (row: any) => row.stock },
    { 
      key: 'variants', 
      header: 'Variants', 
      render: (row: any) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.75rem' }}>
          {row.colors && row.colors.length > 0 && (
            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--admin-text-muted)' }}>Colors:</span>
              {row.colors.map((c: string) => (
                <span key={c} style={{ padding: '0.1rem 0.35rem', backgroundColor: 'var(--admin-surface-hover)', borderRadius: '3px' }}>{c}</span>
              ))}
            </div>
          )}
          {row.sizes && row.sizes.length > 0 && (
            <div style={{ display: 'flex', gap: '0.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ color: 'var(--admin-text-muted)' }}>Sizes:</span>
              {row.sizes.map((s: string) => (
                <span key={s} style={{ padding: '0.1rem 0.35rem', backgroundColor: 'var(--admin-surface-hover)', borderRadius: '3px' }}>{s}</span>
              ))}
            </div>
          )}
          {(!row.colors || row.colors.length === 0) && (!row.sizes || row.sizes.length === 0) && (
            <span style={{ color: 'var(--admin-text-muted)' }}>None</span>
          )}
        </div>
      )
    },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status === 'active' ? 'PUBLISHED' : 'DRAFT'} /> },
    { 
      key: 'actions', 
      header: 'Actions', 
      render: (row: any) => (
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button onClick={() => openModal(row)} style={{ padding: '0.25rem 0.5rem', backgroundColor: 'var(--admin-surface-hover)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Edit</button>
          <button onClick={() => handleDelete(row.id)} style={{ padding: '0.25rem 0.5rem', backgroundColor: '#ef4444', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}>Delete</button>
        </div>
      )
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0 }}>Products Management</h1>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', backgroundColor: 'var(--admin-surface)', borderRadius: '6px', overflow: 'hidden', border: '1px solid var(--admin-border)' }}>
            <button 
              onClick={() => setViewMode('list')} 
              style={{ padding: '0.5rem 1rem', border: 'none', backgroundColor: viewMode === 'list' ? 'var(--admin-primary)' : 'transparent', color: viewMode === 'list' ? 'white' : 'var(--admin-text-muted)', cursor: 'pointer', transition: 'all 0.2s' }}>
              ≡ List
            </button>
            <button 
              onClick={() => setViewMode('grid')} 
              style={{ padding: '0.5rem 1rem', border: 'none', backgroundColor: viewMode === 'grid' ? 'var(--admin-primary)' : 'transparent', color: viewMode === 'grid' ? 'white' : 'var(--admin-text-muted)', cursor: 'pointer', transition: 'all 0.2s' }}>
              ⊞ Grid
            </button>
          </div>
          <button onClick={() => openModal()} style={{ backgroundColor: 'var(--admin-primary)', color: 'white', border: 'none', padding: '0.75rem 1.5rem', borderRadius: '6px', cursor: 'pointer', fontWeight: 500 }}>
            + Add Product
          </button>
        </div>
      </div>
      
      {isLoading ? (
        <p>Loading...</p>
      ) : viewMode === 'list' ? (
        <div className="admin-card">
          <AdminTable columns={columns} data={products} keyExtractor={(row) => row.id} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
          {products.map(prod => (
            <div key={prod.id} className="admin-card" style={{ display: 'flex', flexDirection: 'column', padding: '0', overflow: 'hidden' }}>
              <div style={{ height: '200px', backgroundColor: 'var(--admin-border)', position: 'relative' }}>
                {prod.imageUrl ? (
                  <img src={prod.imageUrl} alt={prod.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--admin-text-muted)' }}>No Image</div>
                )}
                <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => openModal(prod)} style={{ padding: '0.25rem 0.5rem', backgroundColor: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', backdropFilter: 'blur(4px)' }}>✎</button>
                  <button onClick={() => handleDelete(prod.id)} style={{ padding: '0.25rem 0.5rem', backgroundColor: 'rgba(239, 68, 68, 0.8)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', backdropFilter: 'blur(4px)' }}>✖</button>
                </div>
                <div style={{ position: 'absolute', bottom: '10px', left: '10px' }}>
                  <StatusBadge status={prod.status === 'active' ? 'PUBLISHED' : 'DRAFT'} />
                </div>
              </div>
              <div style={{ padding: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem' }}>{prod.name}</h3>
                  <span style={{ fontWeight: 'bold', color: 'var(--admin-primary)' }}>${prod.price}</span>
                </div>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{prod.category?.name || 'Uncategorized'}</span>
                  <span>Stock: {prod.stock}</span>
                </div>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--admin-text-muted)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {prod.description || 'No description provided.'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
          <div className="admin-card" style={{ width: '100%', maxWidth: '700px', backgroundColor: 'var(--admin-surface)', maxHeight: '90vh', overflowY: 'auto' }}>
            <h2 style={{ marginTop: 0, marginBottom: '1.5rem' }}>{formData.id ? 'Edit Product' : 'New Product'}</h2>
            <form onSubmit={handleSave} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Product Name</label>
                <input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value, slug: formData.id ? formData.slug : e.target.value.toLowerCase().replace(/ /g, '-')})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Slug</label>
                <input required value={formData.slug} onChange={e => setFormData({...formData, slug: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Category</label>
                <select required value={formData.categoryId} onChange={e => setFormData({...formData, categoryId: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }}>
                  <option value="" disabled>Select Category</option>
                  {categories.map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Price</label>
                <input required type="number" step="0.01" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Stock Quantity</label>
                <input required type="number" value={formData.stock} onChange={e => setFormData({...formData, stock: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>

              {/* Colors: Select presets OR type custom */}
              <div style={{ gridColumn: '1 / -1', padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label style={{ margin: 0, fontWeight: 600, color: 'white', fontSize: '0.875rem' }}>
                    Product Colors ({formData.colors.length} selected)
                  </label>
                  {formData.colors.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, colors: [] })}
                      style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.75rem', cursor: 'pointer', padding: 0 }}
                    >
                      Clear all colors
                    </button>
                  )}
                </div>

                {/* Currently Selected Color Tags */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem', minHeight: '32px', alignItems: 'center' }}>
                  {formData.colors.length === 0 ? (
                    <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.8rem', fontStyle: 'italic' }}>
                      No colors added. Click presets below or type custom color.
                    </span>
                  ) : (
                    formData.colors.map(color => {
                      const isHex = color.startsWith('#');
                      return (
                        <span
                          key={color}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            padding: '0.3rem 0.6rem',
                            borderRadius: '6px',
                            backgroundColor: 'var(--admin-surface-hover)',
                            border: '1px solid var(--admin-border)',
                            color: 'white',
                            fontSize: '0.8rem',
                          }}
                        >
                          {isHex && (
                            <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: color, border: '1px solid rgba(255,255,255,0.4)' }} />
                          )}
                          <span>{color}</span>
                          <button
                            type="button"
                            onClick={() => setFormData({ ...formData, colors: formData.colors.filter(c => c !== color) })}
                            style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, fontSize: '1rem', lineHeight: 1 }}
                          >
                            ×
                          </button>
                        </span>
                      );
                    })
                  )}
                </div>

                {/* Quick Select Presets */}
                <div style={{ marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                    Quick Select Presets:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                    {PRESET_COLORS.map(c => {
                      const isAdded = formData.colors.includes(c.name) || formData.colors.includes(c.hex);
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={() => {
                            if (isAdded) {
                              setFormData({ ...formData, colors: formData.colors.filter(col => col !== c.name && col !== c.hex) });
                            } else {
                              setFormData({ ...formData, colors: [...formData.colors, c.name] });
                            }
                          }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '4px',
                            backgroundColor: isAdded ? 'rgba(99, 102, 241, 0.25)' : 'var(--admin-bg)',
                            border: `1px solid ${isAdded ? 'var(--admin-primary)' : 'var(--admin-border)'}`,
                            color: isAdded ? '#818cf8' : 'var(--admin-text)',
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: c.hex, border: '1px solid rgba(255,255,255,0.3)' }} />
                          {c.name}
                          {isAdded ? ' ✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Color Input + Color Picker */}
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="color"
                    value={colorPickerVal}
                    onChange={e => setColorPickerVal(e.target.value)}
                    title="Choose Hex Color"
                    style={{ width: '40px', height: '38px', padding: 0, border: '1px solid var(--admin-border)', borderRadius: '6px', cursor: 'pointer', backgroundColor: 'transparent' }}
                  />
                  <input
                    type="text"
                    placeholder="Type custom color (e.g. Navy Blue or #0ea5e9)..."
                    value={customColorInput}
                    onChange={e => setCustomColorInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = customColorInput.trim();
                        if (val && !formData.colors.includes(val)) {
                          setFormData({ ...formData, colors: [...formData.colors, val] });
                          setCustomColorInput('');
                        }
                      }
                    }}
                    style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white', fontSize: '0.85rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = customColorInput.trim() || colorPickerVal;
                      if (val && !formData.colors.includes(val)) {
                        setFormData({ ...formData, colors: [...formData.colors, val] });
                        setCustomColorInput('');
                      }
                    }}
                    style={{ padding: '0.6rem 1rem', backgroundColor: 'var(--admin-surface-hover)', border: '1px solid var(--admin-border)', color: 'white', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    + Add Color
                  </button>
                </div>
              </div>

              {/* Sizes: Select presets OR type custom */}
              <div style={{ gridColumn: '1 / -1', padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.02)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label style={{ margin: 0, fontWeight: 600, color: 'white', fontSize: '0.875rem' }}>
                    Product Sizes ({formData.sizes.length} selected)
                  </label>
                  {formData.sizes.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, sizes: [] })}
                      style={{ background: 'none', border: 'none', color: '#f87171', fontSize: '0.75rem', cursor: 'pointer', padding: 0 }}
                    >
                      Clear all sizes
                    </button>
                  )}
                </div>

                {/* Currently Selected Size Tags */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem', minHeight: '32px', alignItems: 'center' }}>
                  {formData.sizes.length === 0 ? (
                    <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.8rem', fontStyle: 'italic' }}>
                      No sizes added. Click presets below or type custom size.
                    </span>
                  ) : (
                    formData.sizes.map(size => (
                      <span
                        key={size}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.4rem',
                          padding: '0.3rem 0.6rem',
                          borderRadius: '6px',
                          backgroundColor: 'var(--admin-surface-hover)',
                          border: '1px solid var(--admin-border)',
                          color: 'white',
                          fontSize: '0.8rem',
                          fontWeight: 'bold',
                        }}
                      >
                        <span>{size}</span>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, sizes: formData.sizes.filter(s => s !== size) })}
                          style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, fontSize: '1rem', lineHeight: 1 }}
                        >
                          ×
                        </button>
                      </span>
                    ))
                  )}
                </div>

                {/* Quick Select Presets */}
                <div style={{ marginBottom: '0.75rem' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.35rem' }}>
                    Quick Select Sizes:
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                    {PRESET_SIZES.map(s => {
                      const isAdded = formData.sizes.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            if (isAdded) {
                              setFormData({ ...formData, sizes: formData.sizes.filter(sz => sz !== s) });
                            } else {
                              setFormData({ ...formData, sizes: [...formData.sizes, s] });
                            }
                          }}
                          style={{
                            minWidth: '34px',
                            padding: '0.25rem 0.5rem',
                            borderRadius: '4px',
                            backgroundColor: isAdded ? 'rgba(99, 102, 241, 0.25)' : 'var(--admin-bg)',
                            border: `1px solid ${isAdded ? 'var(--admin-primary)' : 'var(--admin-border)'}`,
                            color: isAdded ? '#818cf8' : 'var(--admin-text)',
                            fontSize: '0.75rem',
                            fontWeight: isAdded ? 'bold' : 'normal',
                            cursor: 'pointer',
                            textAlign: 'center',
                          }}
                        >
                          {s} {isAdded ? '✓' : ''}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Size Input */}
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                  <input
                    type="text"
                    placeholder="Type custom size (e.g. 10.5, 46, Small, Free Size)..."
                    value={customSizeInput}
                    onChange={e => setCustomSizeInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const val = customSizeInput.trim();
                        if (val && !formData.sizes.includes(val)) {
                          setFormData({ ...formData, sizes: [...formData.sizes, val] });
                          setCustomSizeInput('');
                        }
                      }
                    }}
                    style={{ flex: 1, padding: '0.6rem 0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white', fontSize: '0.85rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const val = customSizeInput.trim();
                      if (val && !formData.sizes.includes(val)) {
                        setFormData({ ...formData, sizes: [...formData.sizes, val] });
                        setCustomSizeInput('');
                      }
                    }}
                    style={{ padding: '0.6rem 1rem', backgroundColor: 'var(--admin-surface-hover)', border: '1px solid var(--admin-border)', color: 'white', borderRadius: '6px', cursor: 'pointer', fontSize: '0.85rem' }}
                  >
                    + Add Size
                  </button>
                </div>
              </div>

              {/* Stock Quantity matrix: Supports (Colors x Sizes) or (Colors only) or (Sizes only) */}
              {(formData.colors.length > 0 || formData.sizes.length > 0) && (
                <div style={{ gridColumn: '1 / -1', padding: '1rem', backgroundColor: 'rgba(0, 0, 0, 0.25)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div>
                      <h4 style={{ margin: 0, color: 'white', fontSize: '0.9rem', fontWeight: 600 }}>
                        Stock Quantity per Variant ({
                          formData.colors.length > 0 && formData.sizes.length > 0
                            ? formData.colors.length * formData.sizes.length
                            : (formData.colors.length || formData.sizes.length)
                        } Combinations)
                      </h4>
                      <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>
                        {formData.colors.length > 0 && formData.sizes.length === 0
                          ? 'Product has colors without sizes (e.g. Phone, Tablet). Set stock for each color:'
                          : formData.sizes.length > 0 && formData.colors.length === 0
                          ? 'Product has sizes without colors. Set stock for each size:'
                          : 'Specify the exact inventory available for each Color & Size:'}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>Quick fill all:</span>
                      <input
                        type="number"
                        min="0"
                        placeholder="Qty"
                        id="quickFillQtyInput"
                        style={{ width: '60px', padding: '0.3rem 0.5rem', borderRadius: '4px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white', fontSize: '0.8rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const input = document.getElementById('quickFillQtyInput') as HTMLInputElement;
                          const val = input ? parseInt(input.value) : NaN;
                          if (!isNaN(val) && val >= 0) {
                            const updated: Record<string, number> = {};
                            if (formData.colors.length > 0 && formData.sizes.length > 0) {
                              formData.colors.forEach(col => {
                                formData.sizes.forEach(sz => {
                                  updated[`${col}:::${sz}`] = val;
                                });
                              });
                              setFormData({
                                ...formData,
                                variantStocks: updated,
                                stock: String(val * formData.colors.length * formData.sizes.length),
                              });
                            } else if (formData.colors.length > 0) {
                              formData.colors.forEach(col => {
                                updated[`${col}:::NONE`] = val;
                              });
                              setFormData({
                                ...formData,
                                variantStocks: updated,
                                stock: String(val * formData.colors.length),
                              });
                            } else if (formData.sizes.length > 0) {
                              formData.sizes.forEach(sz => {
                                updated[`NONE:::${sz}`] = val;
                              });
                              setFormData({
                                ...formData,
                                variantStocks: updated,
                                stock: String(val * formData.sizes.length),
                              });
                            }
                          }
                        }}
                        style={{ padding: '0.3rem 0.6rem', backgroundColor: 'var(--admin-surface-hover)', border: '1px solid var(--admin-border)', color: 'white', borderRadius: '4px', cursor: 'pointer', fontSize: '0.75rem' }}
                      >
                        Apply
                      </button>
                    </div>
                  </div>

                  <div style={{ maxHeight: '260px', overflowY: 'auto', border: '1px solid var(--admin-border)', borderRadius: '6px' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.825rem', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ backgroundColor: 'var(--admin-bg)', borderBottom: '1px solid var(--admin-border)' }}>
                          {formData.colors.length > 0 && (
                            <th style={{ padding: '0.6rem 0.75rem', color: 'var(--admin-text-muted)', fontWeight: 600 }}>Color</th>
                          )}
                          {formData.sizes.length > 0 && (
                            <th style={{ padding: '0.6rem 0.75rem', color: 'var(--admin-text-muted)', fontWeight: 600 }}>Size</th>
                          )}
                          <th style={{ padding: '0.6rem 0.75rem', color: 'var(--admin-text-muted)', fontWeight: 600, textAlign: 'right' }}>Stock quantity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Case 1: Colors AND Sizes */}
                        {formData.colors.length > 0 && formData.sizes.length > 0 && (
                          formData.colors.map(color => {
                            return formData.sizes.map(size => {
                              const key = `${color}:::${size}`;
                              const currentStock = formData.variantStocks[key] !== undefined ? formData.variantStocks[key] : (Number(formData.stock) || 0);
                              return (
                                <tr key={key} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                  <td style={{ padding: '0.5rem 0.75rem', color: 'white', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    {color.startsWith('#') && (
                                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: color, border: '1px solid rgba(255,255,255,0.4)' }} />
                                    )}
                                    <span>{color}</span>
                                  </td>
                                  <td style={{ padding: '0.5rem 0.75rem', color: 'var(--admin-text)', fontWeight: 'bold' }}>
                                    {size}
                                  </td>
                                  <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                                    <input
                                      type="number"
                                      min="0"
                                      value={currentStock}
                                      onChange={e => {
                                        const val = Math.max(0, parseInt(e.target.value) || 0);
                                        const nextStocks = { ...formData.variantStocks, [key]: val };
                                        let total = 0;
                                        formData.colors.forEach(c => {
                                          formData.sizes.forEach(s => {
                                            const k = `${c}:::${s}`;
                                            total += nextStocks[k] !== undefined ? nextStocks[k] : (Number(formData.stock) || 0);
                                          });
                                        });
                                        setFormData({
                                          ...formData,
                                          variantStocks: nextStocks,
                                          stock: String(total),
                                        });
                                      }}
                                      style={{
                                        width: '90px',
                                        padding: '0.35rem 0.5rem',
                                        borderRadius: '4px',
                                        backgroundColor: 'var(--admin-bg)',
                                        border: currentStock === 0 ? '1px solid #ef4444' : '1px solid var(--admin-border)',
                                        color: currentStock === 0 ? '#ef4444' : 'white',
                                        textAlign: 'right',
                                        fontWeight: 'bold',
                                      }}
                                    />
                                  </td>
                                </tr>
                              );
                            });
                          })
                        )}

                        {/* Case 2: Colors only (e.g. Phone, iPad, Gadget) */}
                        {formData.colors.length > 0 && formData.sizes.length === 0 && (
                          formData.colors.map(color => {
                            const key = `${color}:::NONE`;
                            const currentStock = formData.variantStocks[key] !== undefined ? formData.variantStocks[key] : (Number(formData.stock) || 0);
                            return (
                              <tr key={key} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                <td style={{ padding: '0.5rem 0.75rem', color: 'white', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                  {color.startsWith('#') && (
                                    <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: color, border: '1px solid rgba(255,255,255,0.4)' }} />
                                  )}
                                  <span>{color}</span>
                                </td>
                                <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    value={currentStock}
                                    onChange={e => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      const nextStocks = { ...formData.variantStocks, [key]: val };
                                      let total = 0;
                                      formData.colors.forEach(c => {
                                        const k = `${c}:::NONE`;
                                        total += nextStocks[k] !== undefined ? nextStocks[k] : (Number(formData.stock) || 0);
                                      });
                                      setFormData({
                                        ...formData,
                                        variantStocks: nextStocks,
                                        stock: String(total),
                                      });
                                    }}
                                    style={{
                                      width: '90px',
                                      padding: '0.35rem 0.5rem',
                                      borderRadius: '4px',
                                      backgroundColor: 'var(--admin-bg)',
                                      border: currentStock === 0 ? '1px solid #ef4444' : '1px solid var(--admin-border)',
                                      color: currentStock === 0 ? '#ef4444' : 'white',
                                      textAlign: 'right',
                                      fontWeight: 'bold',
                                    }}
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}

                        {/* Case 3: Sizes only */}
                        {formData.sizes.length > 0 && formData.colors.length === 0 && (
                          formData.sizes.map(size => {
                            const key = `NONE:::${size}`;
                            const currentStock = formData.variantStocks[key] !== undefined ? formData.variantStocks[key] : (Number(formData.stock) || 0);
                            return (
                              <tr key={key} style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                                <td style={{ padding: '0.5rem 0.75rem', color: 'var(--admin-text)', fontWeight: 'bold' }}>
                                  {size}
                                </td>
                                <td style={{ padding: '0.5rem 0.75rem', textAlign: 'right' }}>
                                  <input
                                    type="number"
                                    min="0"
                                    value={currentStock}
                                    onChange={e => {
                                      const val = Math.max(0, parseInt(e.target.value) || 0);
                                      const nextStocks = { ...formData.variantStocks, [key]: val };
                                      let total = 0;
                                      formData.sizes.forEach(s => {
                                        const k = `NONE:::${s}`;
                                        total += nextStocks[k] !== undefined ? nextStocks[k] : (Number(formData.stock) || 0);
                                      });
                                      setFormData({
                                        ...formData,
                                        variantStocks: nextStocks,
                                        stock: String(total),
                                      });
                                    }}
                                    style={{
                                      width: '90px',
                                      padding: '0.35rem 0.5rem',
                                      borderRadius: '4px',
                                      backgroundColor: 'var(--admin-bg)',
                                      border: currentStock === 0 ? '1px solid #ef4444' : '1px solid var(--admin-border)',
                                      color: currentStock === 0 ? '#ef4444' : 'white',
                                      textAlign: 'right',
                                      fontWeight: 'bold',
                                    }}
                                  />
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Primary Image (Upload or URL)</label>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <input type="file" accept="image/*" onChange={handleFileChange} style={{ flex: 1, padding: '0.5rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
                  <input value={formData.imageUrl && !formData.imageUrl.startsWith('data:') ? formData.imageUrl : ''} onChange={e => { setFile(null); setFormData({...formData, imageUrl: e.target.value}) }} placeholder="Or image URL..." style={{ flex: 1, padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
                </div>
                {formData.imageUrl && (
                  <div style={{ marginTop: '0.5rem', height: '120px', borderRadius: '6px', overflow: 'hidden', border: '1px dashed var(--admin-border)' }}>
                    <img src={formData.imageUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                )}
              </div>
              
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Status</label>
                <select required value={formData.status} onChange={e => setFormData({...formData, status: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }}>
                  <option value="active">Active (Published)</option>
                  <option value="inactive">Inactive (Draft)</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>

              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Description</label>
                <textarea rows={4} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={{ padding: '0.75rem 1.5rem', backgroundColor: 'transparent', border: '1px solid var(--admin-border)', color: 'var(--admin-text)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '0.75rem 1.5rem', backgroundColor: 'var(--admin-primary)', border: 'none', color: 'white', borderRadius: '6px', cursor: 'pointer' }}>Save Product</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminProductsPage;
