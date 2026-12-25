import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  Mail, 
  Phone, 
  ShoppingBag, 
  Calendar, 
  ShieldCheck, 
  ShieldAlert, 
  Eye, 
  X, 
  MapPin, 
  RefreshCw,
  UserCheck,
  UserX
} from 'lucide-react';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

interface CustomerItem {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  role: string;
  isEmailVerified: boolean;
  isSuspended?: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: {
    orders: number;
    reviews: number;
    addresses: number;
  };
}

interface CustomerDetails extends CustomerItem {
  addresses?: Array<{
    id: string;
    street: string;
    city: string;
    province?: string;
    isDefault: boolean;
  }>;
  orders?: Array<{
    id: string;
    status: string;
    paymentMethod: string;
    totalAmount: number;
    createdAt: string;
  }>;
}

export const AdminCustomersPage: React.FC = () => {
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'VERIFIED' | 'UNVERIFIED' | 'SUSPENDED'>('ALL');
  
  // Details Modal
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerDetails, setCustomerDetails] = useState<CustomerDetails | null>(null);
  const [isDetailsLoading, setIsDetailsLoading] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);

  const fetchCustomers = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get(ENDPOINTS.ADMIN.CUSTOMERS);
      const data = Array.isArray(res.data) ? res.data : (res.data?.customers || []);
      setCustomers(data);
    } catch (err) {
      console.error('Failed to fetch customers', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const openCustomerDetails = async (id: string) => {
    setSelectedCustomerId(id);
    setIsDetailsLoading(true);
    try {
      const res = await apiClient.get(ENDPOINTS.ADMIN.CUSTOMER_DETAIL(id));
      setCustomerDetails(res.data?.customer || res.data);
    } catch (err) {
      console.error('Failed to load customer details', err);
      alert('Could not load customer details.');
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const handleToggleVerification = async (customer: CustomerItem | CustomerDetails) => {
    const nextStatus = !customer.isEmailVerified;
    const confirmMsg = nextStatus
      ? `Verify account for ${customer.name}?`
      : `Unverify account for ${customer.name}?`;
    
    if (!window.confirm(confirmMsg)) return;

    try {
      setIsUpdatingStatus(true);
      await apiClient.patch(ENDPOINTS.ADMIN.CUSTOMER_STATUS(customer.id), {
        isEmailVerified: nextStatus,
      });

      // Update in local state
      setCustomers(prev =>
        prev.map(c => (c.id === customer.id ? { ...c, isEmailVerified: nextStatus } : c))
      );

      if (customerDetails && customerDetails.id === customer.id) {
        setCustomerDetails({ ...customerDetails, isEmailVerified: nextStatus });
      }
    } catch (err) {
      console.error('Failed to update customer status', err);
      alert('Failed to update customer verification status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleToggleSuspend = async (customer: CustomerItem | CustomerDetails) => {
    const nextSuspended = !customer.isSuspended;
    const confirmMsg = nextSuspended
      ? `Suspend ${customer.name}? They will immediately lose access to their account.`
      : `Restore active access for ${customer.name}?`;

    if (!window.confirm(confirmMsg)) return;

    try {
      setIsUpdatingStatus(true);
      await apiClient.patch(ENDPOINTS.ADMIN.CUSTOMER_STATUS(customer.id), {
        isSuspended: nextSuspended,
      });

      setCustomers((prev) =>
        prev.map((c) => (c.id === customer.id ? { ...c, isSuspended: nextSuspended } : c)),
      );

      if (customerDetails && customerDetails.id === customer.id) {
        setCustomerDetails({ ...customerDetails, isSuspended: nextSuspended });
      }
    } catch (err) {
      console.error('Failed to update customer suspension', err);
      alert('Failed to update customer suspension status.');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = 
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery));
    
    if (!matchesSearch) return false;

    if (statusFilter === 'SUSPENDED') return Boolean(c.isSuspended);
    if (statusFilter === 'VERIFIED') return c.isEmailVerified && !c.isSuspended;
    if (statusFilter === 'UNVERIFIED') return !c.isEmailVerified;
    return true;
  });

  return (
    <div className="admin-customers-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Banner / Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: 'var(--admin-text)', letterSpacing: '-0.02em' }}>
            Customer Directory
          </h1>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>
            Inspect client accounts, view lifetime orders, addresses, and manage account statuses.
          </p>
        </div>

        <button 
          onClick={fetchCustomers}
          disabled={isLoading}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.65rem 1.15rem',
            background: 'var(--admin-surface)',
            border: '1px solid var(--admin-border)',
            borderRadius: '8px',
            color: 'var(--admin-text)',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: 500,
            transition: 'all 0.2s ease',
          }}
        >
          <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
        <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-border)', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>Total Customers</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.1)', color: '#818cf8' }}>
              <Users size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: 'var(--admin-text)' }}>
            {customers.length}
          </div>
        </div>

        <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-border)', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>Verified Accounts</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', color: '#34d399' }}>
              <ShieldCheck size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: '#10b981' }}>
            {customers.filter(c => c.isEmailVerified).length}
          </div>
        </div>

        <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-border)', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>Unverified / Pending</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.1)', color: '#fbbf24' }}>
              <ShieldAlert size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: '#f59e0b' }}>
            {customers.filter(c => !c.isEmailVerified).length}
          </div>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        flexWrap: 'wrap',
        background: 'var(--admin-surface)',
        padding: '0.85rem 1.25rem',
        borderRadius: '10px',
        border: '1px solid var(--admin-border)',
      }}>
        <div style={{ position: 'relative', flex: '1 1 300px', maxWidth: '420px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--admin-text-muted)' }} />
          <input 
            type="text"
            placeholder="Search customer by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '0.6rem 0.75rem 0.6rem 2.25rem',
              backgroundColor: 'var(--admin-bg)',
              border: '1px solid var(--admin-border)',
              borderRadius: '8px',
              color: 'var(--admin-text)',
              fontSize: '0.875rem',
              outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {(['ALL', 'VERIFIED', 'UNVERIFIED', 'SUSPENDED'] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setStatusFilter(filter)}
              style={{
                padding: '0.45rem 0.9rem',
                borderRadius: '6px',
                border: '1px solid var(--admin-border)',
                background: statusFilter === filter ? 'var(--admin-primary)' : 'transparent',
                color: statusFilter === filter ? '#fff' : 'var(--admin-text-muted)',
                cursor: 'pointer',
                fontSize: '0.8rem',
                fontWeight: 600,
                transition: 'all 0.15s ease',
              }}
            >
              {filter}
            </button>
          ))}
        </div>
      </div>

      {/* Customers Table */}
      <div className="admin-card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--admin-border)', borderRadius: '12px', background: 'var(--admin-card-bg)' }}>
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Total Orders</th>
                <th>Registered</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '3rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem', color: 'var(--admin-text-muted)' }}>
                      <RefreshCw size={24} className="animate-spin" />
                      <span>Loading customers...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: 'var(--admin-text-muted)' }}>
                    No customer accounts found matching your query.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map(customer => {
                  const initial = customer.name ? customer.name.charAt(0).toUpperCase() : customer.email.charAt(0).toUpperCase();
                  const registeredDate = new Date(customer.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });

                  return (
                    <tr key={customer.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                          {customer.avatarUrl ? (
                            <img 
                              src={customer.avatarUrl} 
                              alt={customer.name} 
                              style={{ width: '38px', height: '38px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--admin-border)' }} 
                            />
                          ) : (
                            <div style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#fff',
                              fontWeight: 700,
                              fontSize: '0.9rem',
                            }}>
                              {initial}
                            </div>
                          )}
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <strong style={{ color: 'var(--admin-text)', fontSize: '0.92rem' }}>{customer.name}</strong>
                            <span style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)' }}>ID: {customer.id.slice(0, 8)}...</span>
                          </div>
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.85rem' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--admin-text)' }}>
                            <Mail size={13} style={{ color: 'var(--admin-text-muted)' }} />
                            {customer.email}
                          </span>
                          {customer.phone && (
                            <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--admin-text-muted)' }}>
                              <Phone size={13} />
                              {customer.phone}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                          {customer.isSuspended && (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              background: 'rgba(239, 68, 68, 0.14)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}>
                              <UserX size={13} /> Suspended
                            </span>
                          )}
                          {customer.isEmailVerified ? (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              background: 'rgba(16, 185, 129, 0.12)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.25)',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}>
                              <ShieldCheck size={13} /> Verified
                            </span>
                          ) : (
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              padding: '0.25rem 0.65rem',
                              borderRadius: '9999px',
                              background: 'rgba(245, 158, 11, 0.12)',
                              color: '#fbbf24',
                              border: '1px solid rgba(245, 158, 11, 0.25)',
                              fontSize: '0.75rem',
                              fontWeight: 600,
                            }}>
                              <ShieldAlert size={13} /> Unverified
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.875rem', color: 'var(--admin-text)' }}>
                          <ShoppingBag size={14} style={{ color: 'var(--admin-primary)' }} />
                          <strong>{customer._count?.orders ?? 0}</strong> orders
                        </div>
                      </td>

                      <td style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <Calendar size={13} />
                          {registeredDate}
                        </div>
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                          <button
                            onClick={() => openCustomerDetails(customer.id)}
                            style={{
                              padding: '0.4rem 0.75rem',
                              background: 'rgba(99, 102, 241, 0.14)',
                              color: 'var(--admin-primary)',
                              border: '1px solid rgba(99, 102, 241, 0.3)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              transition: 'all 0.15s ease',
                            }}
                            title="View Customer Details"
                          >
                            <Eye size={14} /> Details
                          </button>

                          <button
                            onClick={() => handleToggleVerification(customer)}
                            disabled={isUpdatingStatus}
                            style={{
                              padding: '0.4rem 0.65rem',
                              background: customer.isEmailVerified ? 'rgba(245, 158, 11, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                              color: customer.isEmailVerified ? '#d97706' : '#10b981',
                              border: customer.isEmailVerified ? '1px solid rgba(245, 158, 11, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              transition: 'all 0.15s ease',
                            }}
                            title={customer.isEmailVerified ? 'Mark as Unverified' : 'Mark as Verified'}
                          >
                            {customer.isEmailVerified ? <ShieldAlert size={14} /> : <UserCheck size={14} />}
                            {customer.isEmailVerified ? 'Unverify' : 'Verify'}
                          </button>

                          <button
                            onClick={() => handleToggleSuspend(customer)}
                            disabled={isUpdatingStatus}
                            style={{
                              padding: '0.4rem 0.65rem',
                              background: customer.isSuspended ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)',
                              color: customer.isSuspended ? '#10b981' : '#ef4444',
                              border: customer.isSuspended ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(239, 68, 68, 0.3)',
                              borderRadius: '6px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.35rem',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                              transition: 'all 0.15s ease',
                            }}
                            title={customer.isSuspended ? 'Restore Account Access' : 'Suspend Customer Account'}
                          >
                            {customer.isSuspended ? <UserCheck size={14} /> : <UserX size={14} />}
                            {customer.isSuspended ? 'Unsuspend' : 'Suspend'}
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

      {/* Customer Details Modal */}
      {selectedCustomerId && (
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
            maxWidth: '680px',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
          }}>
            {/* Modal Header */}
            <div style={{
              padding: '1.25rem 1.5rem',
              borderBottom: '1px solid var(--admin-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Users size={20} style={{ color: 'var(--admin-primary)' }} />
                <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--admin-text)', fontWeight: 700 }}>
                  Customer Profile
                </h2>
              </div>
              <button
                onClick={() => setSelectedCustomerId(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--admin-text-muted)',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  borderRadius: '6px',
                  display: 'flex',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {isDetailsLoading || !customerDetails ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--admin-text-muted)' }}>
                  <RefreshCw size={24} className="animate-spin" />
                  <p style={{ marginTop: '0.5rem' }}>Fetching customer details...</p>
                </div>
              ) : (
                <>
                  {/* Customer Identity Banner */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1.25rem',
                    padding: '1.25rem',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--admin-border)',
                  }}>
                    {customerDetails.avatarUrl ? (
                      <img 
                        src={customerDetails.avatarUrl} 
                        alt={customerDetails.name} 
                        style={{ width: '64px', height: '64px', borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--admin-primary)' }} 
                      />
                    ) : (
                      <div style={{
                        width: '64px',
                        height: '64px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, #6366f1 0%, #a855f7 100%)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: '1.5rem',
                      }}>
                        {customerDetails.name ? customerDetails.name.charAt(0).toUpperCase() : 'C'}
                      </div>
                    )}
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: '1.3rem', color: 'var(--admin-text)' }}>{customerDetails.name}</h3>
                        {customerDetails.isEmailVerified ? (
                          <span style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '6px',
                            background: 'rgba(16, 185, 129, 0.15)',
                            color: '#34d399',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            Verified Account
                          </span>
                        ) : (
                          <span style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '6px',
                            background: 'rgba(245, 158, 11, 0.15)',
                            color: '#fbbf24',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            Unverified
                          </span>
                        )}
                      </div>
                      <div style={{ marginTop: '0.4rem', color: 'var(--admin-text-muted)', fontSize: '0.875rem', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                        <span>Email: <strong style={{ color: 'var(--admin-text)' }}>{customerDetails.email}</strong></span>
                        <span>Phone: <strong style={{ color: 'var(--admin-text)' }}>{customerDetails.phone || 'None provided'}</strong></span>
                        <span>User UUID: <span style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{customerDetails.id}</span></span>
                      </div>
                    </div>

                    <button
                      onClick={() => handleToggleVerification(customerDetails)}
                      disabled={isUpdatingStatus}
                      style={{
                        padding: '0.65rem 1rem',
                        background: customerDetails.isEmailVerified ? 'rgba(239, 68, 68, 0.15)' : 'rgba(16, 185, 129, 0.15)',
                        color: customerDetails.isEmailVerified ? '#f87171' : '#34d399',
                        border: customerDetails.isEmailVerified ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(16, 185, 129, 0.3)',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontSize: '0.825rem',
                        fontWeight: 600,
                        alignSelf: 'center',
                      }}
                    >
                      {customerDetails.isEmailVerified ? 'Suspend / Unverify' : 'Verify Account'}
                    </button>
                  </div>

                  {/* Saved Addresses Section */}
                  <div>
                    <h4 style={{ margin: '0 0 0.75rem', color: 'var(--admin-text)', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <MapPin size={16} style={{ color: 'var(--admin-primary)' }} /> Saved Addresses ({customerDetails.addresses?.length || 0})
                    </h4>
                    {customerDetails.addresses && customerDetails.addresses.length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                        {customerDetails.addresses.map(addr => (
                          <div key={addr.id} style={{
                            padding: '0.85rem 1rem',
                            borderRadius: '8px',
                            background: 'var(--admin-bg)',
                            border: '1px solid var(--admin-border)',
                            fontSize: '0.85rem',
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                              <strong style={{ color: 'var(--admin-text)' }}>{addr.city || 'Address'}</strong>
                              {addr.isDefault && (
                                <span style={{ fontSize: '0.7rem', color: '#818cf8', background: 'rgba(99, 102, 241, 0.15)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                                  Default
                                </span>
                              )}
                            </div>
                            <div style={{ color: 'var(--admin-text-muted)' }}>{addr.street}</div>
                            {addr.province && <div style={{ color: 'var(--admin-text-muted)' }}>{addr.province}</div>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>No saved addresses on file.</p>
                    )}
                  </div>

                  {/* Recent Orders Section */}
                  <div>
                    <h4 style={{ margin: '0 0 0.75rem', color: 'var(--admin-text)', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <ShoppingBag size={16} style={{ color: 'var(--admin-primary)' }} /> Recent Orders ({customerDetails.orders?.length || 0})
                    </h4>
                    {customerDetails.orders && customerDetails.orders.length > 0 ? (
                      <div style={{ overflowX: 'auto', border: '1px solid var(--admin-border)', borderRadius: '8px' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
                          <thead>
                            <tr style={{ background: 'var(--admin-bg)', borderBottom: '1px solid var(--admin-border)', color: 'var(--admin-text-muted)' }}>
                              <th style={{ padding: '0.65rem 0.85rem' }}>Order #</th>
                              <th style={{ padding: '0.65rem 0.85rem' }}>Date</th>
                              <th style={{ padding: '0.65rem 0.85rem' }}>Status</th>
                              <th style={{ padding: '0.65rem 0.85rem' }}>Payment</th>
                              <th style={{ padding: '0.65rem 0.85rem', textAlign: 'right' }}>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {customerDetails.orders.map(order => (
                              <tr key={order.id} style={{ borderBottom: '1px solid var(--admin-border)' }}>
                                <td style={{ padding: '0.65rem 0.85rem', color: 'var(--admin-text)', fontWeight: 600 }}>#{order.id}</td>
                                <td style={{ padding: '0.65rem 0.85rem', color: 'var(--admin-text-muted)' }}>
                                  {new Date(order.createdAt).toLocaleDateString()}
                                </td>
                                <td style={{ padding: '0.65rem 0.85rem' }}>
                                  <span style={{
                                    padding: '0.2rem 0.5rem',
                                    borderRadius: '4px',
                                    fontSize: '0.75rem',
                                    fontWeight: 600,
                                    background: 'rgba(99, 102, 241, 0.1)',
                                    color: '#818cf8',
                                  }}>
                                    {order.status}
                                  </span>
                                </td>
                                <td style={{ padding: '0.65rem 0.85rem', color: 'var(--admin-text-muted)' }}>
                                  {order.paymentMethod}
                                </td>
                                <td style={{ padding: '0.65rem 0.85rem', textAlign: 'right', color: '#10b981', fontWeight: 600 }}>
                                  ${order.totalAmount.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>No order history recorded yet.</p>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--admin-border)',
              display: 'flex',
              justifyContent: 'flex-end',
            }}>
              <button
                onClick={() => setSelectedCustomerId(null)}
                style={{
                  padding: '0.6rem 1.25rem',
                  borderRadius: '8px',
                  background: 'var(--admin-primary)',
                  color: '#fff',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCustomersPage;
