import React, { useState, useEffect } from 'react';
import { AdminTable } from '../../components/admin/AdminTable';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const AdminCategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [formData, setFormData] = useState({ id: '', name: '', description: '', slug: '', imageUrl: '' });

  const [file, setFile] = useState<File | null>(null);

  const fetchCategories = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get(ENDPOINTS.ADMIN.CATEGORIES);
      setCategories(res.data);
    } catch (err) {
      console.error('Failed to fetch categories', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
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
      Object.keys(formData).forEach(key => {
        if (key !== 'imageUrl' && (formData as any)[key] !== '') {
          data.append(key, (formData as any)[key]);
        }
      });
      
      if (file) {
        data.append('file', file);
      } else if (formData.imageUrl && !formData.imageUrl.startsWith('data:')) {
        data.append('imageUrl', formData.imageUrl);
      }

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };

      if (formData.id) {
        await apiClient.patch(ENDPOINTS.ADMIN.CATEGORY_DETAIL(formData.id), data, config);
      } else {
        await apiClient.post(ENDPOINTS.ADMIN.CATEGORIES, data, config);
      }
      setIsModalOpen(false);
      fetchCategories();
    } catch (err) {
      console.error('Failed to save category', err);
      alert('Failed to save category. Make sure slug is unique.');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this category?')) return;
    try {
      await apiClient.delete(ENDPOINTS.ADMIN.CATEGORY_DETAIL(id));
      fetchCategories();
    } catch (err) {
      console.error('Failed to delete category', err);
      alert('Failed to delete. It might be in use by a product.');
    }
  };

  const openModal = (category?: any) => {
    setFile(null);
    if (category) {
      setFormData({ ...category, imageUrl: category.imageUrl || '' });
    } else {
      setFormData({ id: '', name: '', description: '', slug: '', imageUrl: '' });
    }
    setIsModalOpen(true);
  };

  const columns = [
    { key: 'image', header: 'Image', render: (row: any) => row.imageUrl ? <img src={row.imageUrl} alt={row.name} style={{ width: '40px', height: '40px', objectFit: 'cover', borderRadius: '4px' }} /> : <div style={{ width: '40px', height: '40px', backgroundColor: 'var(--admin-border)', borderRadius: '4px' }} /> },
    { key: 'name', header: 'Name', render: (row: any) => <strong>{row.name}</strong> },
    { key: 'slug', header: 'Slug', render: (row: any) => <span style={{ color: 'var(--admin-text-muted)' }}>{row.slug}</span> },
    { key: 'description', header: 'Description', render: (row: any) => <span className="text-gray-400">{row.description?.substring(0, 50)}...</span> },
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
        <h1 style={{ margin: 0 }}>Categories Management</h1>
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
            + Add Category
          </button>
        </div>
      </div>
      
      {isLoading ? (
        <p>Loading...</p>
      ) : viewMode === 'list' ? (
        <div className="admin-card">
          <AdminTable columns={columns} data={categories} keyExtractor={(row) => row.id} />
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.5rem' }}>
          {categories.map(cat => (
            <div key={cat.id} className="admin-card" style={{ display: 'flex', flexDirection: 'column', padding: '0', overflow: 'hidden' }}>
              <div style={{ height: '160px', backgroundColor: 'var(--admin-border)', position: 'relative' }}>
                {cat.imageUrl ? (
                  <img src={cat.imageUrl} alt={cat.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--admin-text-muted)' }}>No Image</div>
                )}
                <div style={{ position: 'absolute', top: '10px', right: '10px', display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => openModal(cat)} style={{ padding: '0.25rem 0.5rem', backgroundColor: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', backdropFilter: 'blur(4px)' }}>✎</button>
                  <button onClick={() => handleDelete(cat.id)} style={{ padding: '0.25rem 0.5rem', backgroundColor: 'rgba(239, 68, 68, 0.8)', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', backdropFilter: 'blur(4px)' }}>✖</button>
                </div>
              </div>
              <div style={{ padding: '1.25rem' }}>
                <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1.1rem' }}>{cat.name}</h3>
                <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem', marginBottom: '0.5rem' }}>Slug: {cat.slug}</div>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--admin-text-muted)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                  {cat.description || 'No description provided.'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {isModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
          <div className="admin-card" style={{ width: '100%', maxWidth: '500px', backgroundColor: 'var(--admin-surface)' }}>
            <h2 style={{ marginTop: 0, marginBottom: '1.5rem' }}>{formData.id ? 'Edit Category' : 'New Category'}</h2>
            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Name</label>
                <input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value, slug: formData.id ? formData.slug : e.target.value.toLowerCase().replace(/ /g, '-')})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Slug</label>
                <input required value={formData.slug} onChange={e => setFormData({...formData, slug: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Image (Upload or URL)</label>
                <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem' }}>
                  <input type="file" accept="image/*" onChange={handleFileChange} style={{ flex: 1, padding: '0.5rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
                  <input value={formData.imageUrl && !formData.imageUrl.startsWith('data:') ? formData.imageUrl : ''} onChange={e => { setFile(null); setFormData({...formData, imageUrl: e.target.value}) }} placeholder="Or image URL..." style={{ flex: 1, padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
                </div>
                {formData.imageUrl && (
                  <div style={{ marginTop: '0.5rem', height: '100px', borderRadius: '6px', overflow: 'hidden', border: '1px dashed var(--admin-border)' }}>
                    <img src={formData.imageUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                )}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '0.5rem', color: 'var(--admin-text-muted)' }}>Description</label>
                <textarea rows={3} value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
                <button type="button" onClick={() => setIsModalOpen(false)} style={{ padding: '0.75rem 1.5rem', backgroundColor: 'transparent', border: '1px solid var(--admin-border)', color: 'var(--admin-text)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '0.75rem 1.5rem', backgroundColor: 'var(--admin-primary)', border: 'none', color: 'white', borderRadius: '6px', cursor: 'pointer' }}>Save Category</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCategoriesPage;
