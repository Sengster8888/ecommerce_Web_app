import React, { useState, useEffect } from 'react';
import { AdminTable } from '../../components/admin/AdminTable';
import { StatusBadge } from '../../components/admin/StatusBadge';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

const AdminOrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [trackingNote, setTrackingNote] = useState('');

  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [selectedOrderDetails, setSelectedOrderDetails] = useState<any | null>(null);

  const fetchOrders = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get(ENDPOINTS.ADMIN.ORDERS);
      setOrders(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Failed to fetch orders', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleStatusChange = async (orderId: string, newStatus: string) => {
    if (!window.confirm(`Are you sure you want to update order #${orderId} to ${newStatus}?`)) return;
    try {
      await apiClient.put(ENDPOINTS.ADMIN.UPDATE_ORDER_STATUS(orderId), { status: newStatus });
      fetchOrders();
      if (selectedOrderDetails && selectedOrderDetails.id === orderId) {
        viewOrderDetails(orderId);
      }
    } catch (err: any) {
      console.error('Failed to update status', err);
      alert(err.response?.data?.message || 'Failed to update order status');
    }
  };

  const openNoteModal = (orderId: string) => {
    setSelectedOrderId(orderId);
    setTrackingNote('');
    setIsNoteModalOpen(true);
  };

  const viewOrderDetails = async (orderId: string) => {
    try {
      // AdminOrdersController defines GET /admin/orders/:id
      const res = await apiClient.get(`/admin/orders/${orderId}`);
      setSelectedOrderDetails(res.data);
      setIsDetailsModalOpen(true);
    } catch (err: any) {
      console.error('Failed to fetch order details', err);
      alert('Failed to fetch order details.');
    }
  };

  const handleSubmitNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId || !trackingNote.trim()) return;
    try {
      await apiClient.post(`/orders/${selectedOrderId}/tracking-notes`, { note: trackingNote });
      setIsNoteModalOpen(false);
      alert('Tracking note added successfully!');
      if (selectedOrderDetails && selectedOrderDetails.id === selectedOrderId) {
        viewOrderDetails(selectedOrderId);
      }
    } catch (err: any) {
      console.error('Failed to add tracking note', err);
      alert(err.response?.data?.message || 'Failed to add tracking note');
    }
  };

  const columns = [
    { key: 'id', header: 'Order ID', render: (row: any) => `ORD-${row.id}` },
    { key: 'user', header: 'Customer', render: (row: any) => row.user?.name || row.user?.email || 'Guest' },
    { key: 'amount', header: 'Amount', render: (row: any) => `$${Number(row.totalAmount).toFixed(2)}` },
    { key: 'payment', header: 'Payment', render: (row: any) => row.paymentMethod },
    { key: 'date', header: 'Date', render: (row: any) => new Date(row.createdAt).toLocaleDateString() },
    { key: 'status', header: 'Status', render: (row: any) => <StatusBadge status={row.status} /> },
    { 
      key: 'actions', 
      header: 'Actions', 
      render: (row: any) => {
        const terminalStates = ['DELIVERED', 'CANCELLED', 'REJECTED'];
        
        let nextStatuses: string[] = [];
        if (row.status === 'PENDING') nextStatuses = ['CONFIRMED', 'CANCELLED', 'REJECTED'];
        if (row.status === 'CONFIRMED') nextStatuses = ['PROCESSING', 'CANCELLED'];
        if (row.status === 'PROCESSING') nextStatuses = ['SHIPPED', 'CANCELLED'];
        if (row.status === 'SHIPPED') nextStatuses = ['DELIVERED', 'CANCELLED'];

        return (
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <button 
              onClick={() => viewOrderDetails(row.id)}
              style={{ padding: '0.25rem 0.5rem', backgroundColor: 'transparent', color: 'var(--admin-primary)', border: '1px solid var(--admin-primary)', borderRadius: '4px', cursor: 'pointer' }}
            >
              View
            </button>

            {!terminalStates.includes(row.status) ? (
              <select 
                onChange={(e) => {
                  if (e.target.value) handleStatusChange(row.id, e.target.value);
                  e.target.value = "";
                }}
                value=""
                style={{ 
                  padding: '0.25rem 0.5rem', 
                  backgroundColor: 'var(--admin-bg)', 
                  color: 'white', 
                  border: '1px solid var(--admin-border)', 
                  borderRadius: '4px' 
                }}
              >
                <option value="" disabled>Update Status...</option>
                {nextStatuses.map(status => (
                  <option key={status} value={status}>{status}</option>
                ))}
              </select>
            ) : (
              <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem' }}>No status actions</span>
            )}
            
            <button 
              onClick={() => openNoteModal(row.id)}
              style={{ padding: '0.25rem 0.5rem', backgroundColor: 'var(--admin-surface-hover)', color: 'white', border: '1px solid var(--admin-border)', borderRadius: '4px', cursor: 'pointer' }}
            >
              + Note
            </button>
          </div>
        );
      }
    },
  ];

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ margin: 0 }}>Orders Management</h1>
      </div>
      
      <div className="admin-card">
        {isLoading ? (
          <p>Loading...</p>
        ) : (
          <AdminTable columns={columns} data={orders} keyExtractor={(row) => row.id} />
        )}
      </div>

      {isNoteModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, backdropFilter: 'blur(4px)' }}>
          <div className="admin-card" style={{ width: '100%', maxWidth: '400px', backgroundColor: 'var(--admin-surface)' }}>
            <h2 style={{ marginTop: 0, marginBottom: '1.5rem' }}>Add Tracking Note</h2>
            <p style={{ color: 'var(--admin-text-muted)', marginBottom: '1rem', fontSize: '0.9rem' }}>
              Add an internal note or courier tracking update for Order #ORD-{selectedOrderId}.
            </p>
            <form onSubmit={handleSubmitNote} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <textarea 
                  rows={4}
                  required 
                  value={trackingNote} 
                  onChange={e => setTrackingNote(e.target.value)} 
                  placeholder="e.g. Package handed over to FedEx, tracking #12345678"
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '6px', backgroundColor: 'var(--admin-bg)', border: '1px solid var(--admin-border)', color: 'white', resize: 'vertical' }} 
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setIsNoteModalOpen(false)} style={{ padding: '0.75rem 1.5rem', backgroundColor: 'transparent', border: '1px solid var(--admin-border)', color: 'var(--admin-text)', borderRadius: '6px', cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '0.75rem 1.5rem', backgroundColor: 'var(--admin-primary)', border: 'none', color: 'white', borderRadius: '6px', cursor: 'pointer' }}>Save Note</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isDetailsModalOpen && selectedOrderDetails && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 900, backdropFilter: 'blur(4px)' }}>
          <div className="admin-card" style={{ width: '100%', maxWidth: '700px', backgroundColor: 'var(--admin-surface)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
              <h2 style={{ margin: 0 }}>Order #ORD-{selectedOrderDetails.id} Details</h2>
              <button onClick={() => setIsDetailsModalOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--admin-text-muted)', cursor: 'pointer', fontSize: '1.5rem' }}>&times;</button>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
              <div>
                <h3 style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Customer Info</h3>
                <p style={{ margin: '0 0 0.25rem 0' }}><strong>{selectedOrderDetails.user?.name || 'N/A'}</strong></p>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--admin-text-muted)' }}>{selectedOrderDetails.user?.email || 'N/A'}</p>
                <p style={{ margin: '0 0 0.25rem 0', color: 'var(--admin-text-muted)' }}>{selectedOrderDetails.user?.phone || 'N/A'}</p>
              </div>
              <div>
                <h3 style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Shipping Address</h3>
                {selectedOrderDetails.address ? (
                  <>
                    <p style={{ margin: '0 0 0.25rem 0' }}>{selectedOrderDetails.address.streetAddress}</p>
                    <p style={{ margin: '0 0 0.25rem 0', color: 'var(--admin-text-muted)' }}>{selectedOrderDetails.address.city}, {selectedOrderDetails.address.state}</p>
                    <p style={{ margin: '0 0 0.25rem 0', color: 'var(--admin-text-muted)' }}>{selectedOrderDetails.address.postalCode}, {selectedOrderDetails.address.country}</p>
                  </>
                ) : (
                  <p style={{ margin: 0, color: 'var(--admin-text-muted)' }}>No address provided</p>
                )}
              </div>
            </div>

            <h3 style={{ color: 'var(--admin-text-muted)', fontSize: '0.85rem', textTransform: 'uppercase', marginBottom: '0.5rem', borderBottom: '1px solid var(--admin-border)', paddingBottom: '0.5rem' }}>Tracking & Notes Timeline</h3>
            {selectedOrderDetails.orderTracking && selectedOrderDetails.orderTracking.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                {selectedOrderDetails.orderTracking.map((track: any) => (
                  <div key={track.id} style={{ padding: '1rem', backgroundColor: 'var(--admin-bg)', borderRadius: '8px', borderLeft: '4px solid var(--admin-primary)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                      <strong>{track.status}</strong>
                      <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>{new Date(track.createdAt).toLocaleString()}</span>
                    </div>
                    {track.note && <p style={{ margin: '0.5rem 0 0 0', fontStyle: 'italic', color: 'var(--admin-text-muted)' }}>"{track.note}"</p>}
                    {track.changedByUser && (
                      <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.8rem', color: 'var(--admin-primary)' }}>By: {track.changedByUser.name} ({track.changedByUser.role})</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--admin-text-muted)' }}>No tracking history available.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminOrdersPage;
