import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Search, 
  RefreshCw, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  DollarSign, 
  Eye, 
  X, 
  QrCode
} from 'lucide-react';
import { apiClient } from '../../api/axios';
import { ENDPOINTS } from '../../api/endpoints';

interface PaymentItem {
  id: string;
  orderId: string;
  method: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  amount: number;
  providerReference?: string | null;
  md5?: string | null;
  qrString?: string | null;
  expiresAt?: string | null;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
  order?: {
    id: string;
    status: string;
    totalAmount: number;
    user?: {
      id: string;
      name: string;
      email: string;
      phone?: string | null;
    } | null;
    items?: Array<{
      id: string;
      productNameSnapshot: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      colorSnapshot?: string | null;
      sizeSnapshot?: string | null;
    }>;
  } | null;
}

export const AdminPaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [methodFilter, setMethodFilter] = useState<'ALL' | 'KHQR' | 'COD'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PAID' | 'PENDING' | 'FAILED' | 'REFUNDED'>('ALL');
  const [isMutatingId, setIsMutatingId] = useState<string | null>(null);

  // Details modal
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);
  const [paymentDetails, setPaymentDetails] = useState<PaymentItem | null>(null);
  const [isDetailsLoading, setIsDetailsLoading] = useState<boolean>(false);

  const fetchPayments = async () => {
    try {
      setIsLoading(true);
      const res = await apiClient.get(ENDPOINTS.ADMIN.PAYMENTS);
      setPayments(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Failed to fetch payments', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const openPaymentDetails = async (id: string) => {
    setSelectedPaymentId(id);
    setIsDetailsLoading(true);
    try {
      const res = await apiClient.get(ENDPOINTS.ADMIN.PAYMENT_DETAIL(id));
      setPaymentDetails(res.data);
    } catch (err) {
      console.error('Failed to fetch payment details', err);
      alert('Could not load transaction details.');
    } finally {
      setIsDetailsLoading(false);
    }
  };

  const handleCaptureCod = async (payment: PaymentItem) => {
    if (!window.confirm(`Mark COD payment #${payment.id} ($${payment.amount.toFixed(2)}) as PAID?`)) {
      return;
    }
    try {
      setIsMutatingId(payment.id);
      await apiClient.patch(ENDPOINTS.ADMIN.PAYMENT_CAPTURE(payment.id));
      await fetchPayments();
      if (selectedPaymentId === payment.id) {
        await openPaymentDetails(payment.id);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to capture COD payment.');
    } finally {
      setIsMutatingId(null);
    }
  };

  const handleRefundPayment = async (payment: PaymentItem) => {
    const reason = window.prompt(
      `Enter refund reason for payment #${payment.id} ($${payment.amount.toFixed(2)}) (optional):`,
      '',
    );
    if (reason === null) return;
    try {
      setIsMutatingId(payment.id);
      await apiClient.patch(ENDPOINTS.ADMIN.PAYMENT_REFUND(payment.id), {
        reason: reason.trim() || undefined,
      });
      await fetchPayments();
      if (selectedPaymentId === payment.id) {
        await openPaymentDetails(payment.id);
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to refund payment.');
    } finally {
      setIsMutatingId(null);
    }
  };

  const filteredPayments = payments.filter((p) => {
    const matchesSearch = 
      p.id.includes(searchQuery) ||
      p.orderId.includes(searchQuery) ||
      (p.providerReference && p.providerReference.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.order?.user?.name && p.order.user.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (p.order?.user?.email && p.order.user.email.toLowerCase().includes(searchQuery.toLowerCase()));

    if (!matchesSearch) return false;

    if (methodFilter !== 'ALL' && p.method.toUpperCase() !== methodFilter) {
      return false;
    }

    if (statusFilter !== 'ALL' && p.status !== statusFilter) {
      return false;
    }

    return true;
  });

  const totalPaidAmount = payments
    .filter(p => p.status === 'PAID')
    .reduce((sum, p) => sum + p.amount, 0);

  const totalPendingAmount = payments
    .filter(p => p.status === 'PENDING')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="admin-payments-page" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.75rem', fontWeight: 700, color: 'var(--admin-text)', letterSpacing: '-0.02em' }}>
            Payments & Transactions
          </h1>
          <p style={{ margin: '0.25rem 0 0', color: 'var(--admin-text-muted)', fontSize: '0.9rem' }}>
            Audit Bakong KHQR settlements, Cash on Delivery receipts, and payment references.
          </p>
        </div>

        <button 
          onClick={fetchPayments}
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
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>Total Collected (PAID)</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.1)', color: '#34d399' }}>
              <DollarSign size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: '#10b981' }}>
            ${totalPaidAmount.toFixed(2)}
          </div>
        </div>

        <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-border)', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>Pending Payments</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.1)', color: '#fbbf24' }}>
              <Clock size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: '#f59e0b' }}>
            ${totalPendingAmount.toFixed(2)}
          </div>
        </div>

        <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-border)', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>KHQR Transactions</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.1)', color: '#818cf8' }}>
              <QrCode size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: 'var(--admin-primary)' }}>
            {payments.filter(p => p.method.toLowerCase() === 'khqr').length}
          </div>
        </div>

        <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--admin-card-bg)', border: '1px solid var(--admin-border)', borderRadius: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)', fontWeight: 500 }}>Total Settlements</span>
            <div style={{ padding: '0.4rem', borderRadius: '8px', background: 'var(--admin-surface-hover)', color: 'var(--admin-text)' }}>
              <CreditCard size={18} />
            </div>
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.75rem', color: 'var(--admin-text)' }}>
            {payments.length}
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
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
        <div style={{ position: 'relative', flex: '1 1 300px', maxWidth: '380px' }}>
          <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--admin-text-muted)' }} />
          <input 
            type="text"
            placeholder="Search by Payment ID, Order #, Bank Ref, or Client..."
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

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Method Filter */}
          <div style={{ display: 'flex', backgroundColor: 'var(--admin-bg)', borderRadius: '8px', padding: '2px', border: '1px solid var(--admin-border)' }}>
            {(['ALL', 'KHQR', 'COD'] as const).map((method) => (
              <button
                key={method}
                onClick={() => setMethodFilter(method)}
                style={{
                  padding: '0.4rem 0.8rem',
                  borderRadius: '6px',
                  border: 'none',
                  background: methodFilter === method ? 'var(--admin-primary)' : 'transparent',
                  color: methodFilter === method ? '#fff' : 'var(--admin-text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  transition: 'all 0.15s ease',
                }}
              >
                {method}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div style={{ display: 'flex', backgroundColor: 'var(--admin-bg)', borderRadius: '8px', padding: '2px', border: '1px solid var(--admin-border)' }}>
            {(['ALL', 'PAID', 'PENDING', 'FAILED', 'REFUNDED'] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                style={{
                  padding: '0.4rem 0.8rem',
                  borderRadius: '6px',
                  border: 'none',
                  background: statusFilter === status ? 'var(--admin-primary)' : 'transparent',
                  color: statusFilter === status ? '#fff' : 'var(--admin-text-muted)',
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  transition: 'all 0.15s ease',
                }}
              >
                {status}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="admin-card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--admin-border)', borderRadius: '12px', background: 'var(--admin-card-bg)' }}>
        <div className="admin-table-container">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Txn ID</th>
                <th>Order #</th>
                <th>Customer</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Created Date</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--admin-text-muted)' }}>
                    Loading transactions...
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--admin-text-muted)' }}>
                    No payment records found.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  const isPaid = p.status === 'PAID';
                  const isPending = p.status === 'PENDING';
                  const isFailed = p.status === 'FAILED' || p.status === 'REFUNDED';

                  return (
                    <tr key={p.id}>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600, color: 'var(--admin-text)', fontSize: '0.85rem' }}>
                          #{p.id}
                        </span>
                      </td>

                      <td>
                        <span style={{
                          padding: '0.2rem 0.5rem',
                          borderRadius: '6px',
                          background: 'rgba(99, 102, 241, 0.12)',
                          color: 'var(--admin-primary)',
                          fontSize: '0.8rem',
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          border: '1px solid rgba(99, 102, 241, 0.25)',
                        }}>
                          Order #{p.orderId}
                        </span>
                      </td>

                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ color: 'var(--admin-text)', fontSize: '0.9rem', fontWeight: 500 }}>
                            {p.order?.user?.name || 'Customer'}
                          </span>
                          <span style={{ color: 'var(--admin-text-muted)', fontSize: '0.78rem' }}>
                            {p.order?.user?.email || '—'}
                          </span>
                        </div>
                      </td>

                      <td>
                        <span style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          padding: '0.25rem 0.65rem',
                          borderRadius: '6px',
                          fontSize: '0.78rem',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          background: p.method.toLowerCase() === 'khqr' ? 'rgba(239, 68, 68, 0.12)' : 'rgba(16, 185, 129, 0.12)',
                          color: p.method.toLowerCase() === 'khqr' ? '#ef4444' : '#10b981',
                          border: p.method.toLowerCase() === 'khqr' ? '1px solid rgba(239, 68, 68, 0.25)' : '1px solid rgba(16, 185, 129, 0.25)',
                        }}>
                          {p.method.toLowerCase() === 'khqr' ? <QrCode size={13} /> : <DollarSign size={13} />}
                          {p.method}
                        </span>
                      </td>

                      <td>
                        <strong style={{ color: isPaid ? '#10b981' : 'var(--admin-text)', fontSize: '0.95rem' }}>
                          ${p.amount.toFixed(2)}
                        </strong>
                      </td>

                      <td>
                        {isPaid && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '999px',
                            background: 'rgba(16, 185, 129, 0.12)',
                            color: '#34d399',
                            border: '1px solid rgba(16, 185, 129, 0.25)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            <CheckCircle2 size={12} /> Settled
                          </span>
                        )}
                        {isPending && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '999px',
                            background: 'rgba(245, 158, 11, 0.12)',
                            color: '#fbbf24',
                            border: '1px solid rgba(245, 158, 11, 0.25)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            <Clock size={12} /> Awaiting
                          </span>
                        )}
                        {isFailed && (
                          <span style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.2rem 0.6rem',
                            borderRadius: '999px',
                            background: 'rgba(239, 68, 68, 0.12)',
                            color: '#f87171',
                            border: '1px solid rgba(239, 68, 68, 0.25)',
                            fontSize: '0.75rem',
                            fontWeight: 600,
                          }}>
                            <AlertCircle size={12} /> {p.status}
                          </span>
                        )}
                      </td>

                      <td style={{ fontSize: '0.82rem', color: 'var(--admin-text-muted)' }}>
                        {new Date(p.createdAt).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          {p.status === 'PENDING' && p.method.toLowerCase() === 'cod' && (
                            <button
                              onClick={() => handleCaptureCod(p)}
                              disabled={isMutatingId === p.id}
                              style={{
                                padding: '0.4rem 0.7rem',
                                background: 'rgba(16, 185, 129, 0.15)',
                                color: '#10b981',
                                border: '1px solid rgba(16, 185, 129, 0.35)',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                              }}
                            >
                              {isMutatingId === p.id ? '...' : 'Mark Paid'}
                            </button>
                          )}
                          {p.status === 'PAID' && (
                            <button
                              onClick={() => handleRefundPayment(p)}
                              disabled={isMutatingId === p.id}
                              style={{
                                padding: '0.4rem 0.7rem',
                                background: 'rgba(239, 68, 68, 0.12)',
                                color: '#ef4444',
                                border: '1px solid rgba(239, 68, 68, 0.3)',
                                borderRadius: '6px',
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                              }}
                            >
                              {isMutatingId === p.id ? '...' : 'Refund'}
                            </button>
                          )}
                          <button
                            onClick={() => openPaymentDetails(p.id)}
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
                            }}
                          >
                            <Eye size={13} /> View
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

      {/* Payment Details Modal */}
      {selectedPaymentId && (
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
            maxWidth: '620px',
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <CreditCard size={20} style={{ color: 'var(--admin-primary)' }} />
                <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--admin-text)', fontWeight: 700 }}>
                  Payment Transaction #{selectedPaymentId}
                </h2>
              </div>
              <button
                onClick={() => setSelectedPaymentId(null)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--admin-text-muted)',
                  cursor: 'pointer',
                  padding: '0.35rem',
                  borderRadius: '6px',
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              {isDetailsLoading || !paymentDetails ? (
                <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--admin-text-muted)' }}>
                  <RefreshCw size={24} className="animate-spin" />
                  <p style={{ marginTop: '0.5rem' }}>Retrieving transaction details...</p>
                </div>
              ) : (
                <>
                  {/* Status Banner */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '1.25rem',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--admin-border)',
                  }}>
                    <div>
                      <span style={{ fontSize: '0.85rem', color: 'var(--admin-text-muted)' }}>Total Transaction Amount</span>
                      <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#10b981' }}>
                        ${paymentDetails.amount.toFixed(2)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '0.3rem 0.8rem',
                        borderRadius: '999px',
                        fontSize: '0.825rem',
                        fontWeight: 700,
                        background: paymentDetails.status === 'PAID' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                        color: paymentDetails.status === 'PAID' ? '#34d399' : '#fbbf24',
                        border: paymentDetails.status === 'PAID' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid rgba(245, 158, 11, 0.3)',
                      }}>
                        {paymentDetails.status}
                      </span>
                      <div style={{ fontSize: '0.75rem', color: 'var(--admin-text-muted)', marginTop: '0.25rem' }}>
                        Method: {paymentDetails.method.toUpperCase()}
                      </div>
                    </div>
                  </div>

                  {/* Transaction Metadata Grid */}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', fontSize: '0.85rem' }}>
                    <div style={{ padding: '1rem', background: 'var(--admin-bg)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                      <span style={{ color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.25rem' }}>Associated Order</span>
                      <strong style={{ color: 'var(--admin-text)', fontSize: '0.95rem' }}>#{paymentDetails.orderId}</strong>
                      <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                        Order Status: {paymentDetails.order?.status}
                      </div>
                    </div>

                    <div style={{ padding: '1rem', background: 'var(--admin-bg)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                      <span style={{ color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.25rem' }}>Customer</span>
                      <strong style={{ color: 'var(--admin-text)', fontSize: '0.95rem' }}>{paymentDetails.order?.user?.name || 'Guest'}</strong>
                      <div style={{ color: 'var(--admin-text-muted)', fontSize: '0.78rem', marginTop: '0.2rem' }}>
                        {paymentDetails.order?.user?.email || '—'}
                      </div>
                    </div>

                    {paymentDetails.providerReference && (
                      <div style={{ padding: '1rem', background: 'var(--admin-bg)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                        <span style={{ color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.25rem' }}>Bank / Provider Ref</span>
                        <code style={{ color: '#d97706', fontSize: '0.85rem', wordBreak: 'break-all' }}>
                          {paymentDetails.providerReference}
                        </code>
                      </div>
                    )}

                    {paymentDetails.md5 && (
                      <div style={{ padding: '1rem', background: 'var(--admin-bg)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                        <span style={{ color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.25rem' }}>Bakong MD5 Hash</span>
                        <code style={{ color: 'var(--admin-text)', fontSize: '0.78rem', wordBreak: 'break-all' }}>
                          {paymentDetails.md5}
                        </code>
                      </div>
                    )}

                    <div style={{ padding: '1rem', background: 'var(--admin-bg)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                      <span style={{ color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.25rem' }}>Created Timestamp</span>
                      <span style={{ color: 'var(--admin-text)' }}>{new Date(paymentDetails.createdAt).toLocaleString()}</span>
                    </div>

                    {paymentDetails.paidAt && (
                      <div style={{ padding: '1rem', background: 'var(--admin-bg)', borderRadius: '8px', border: '1px solid var(--admin-border)' }}>
                        <span style={{ color: 'var(--admin-text-muted)', display: 'block', marginBottom: '0.25rem' }}>Settled / Paid At</span>
                        <span style={{ color: '#10b981' }}>{new Date(paymentDetails.paidAt).toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  {/* Order Purchased Items Snapshot */}
                  {paymentDetails.order?.items && paymentDetails.order.items.length > 0 && (
                    <div>
                      <h4 style={{ margin: '0 0 0.75rem', color: 'var(--admin-text)', fontSize: '0.95rem' }}>
                        Order Purchased Items ({paymentDetails.order.items.length})
                      </h4>
                      <div style={{ border: '1px solid var(--admin-border)', borderRadius: '8px', overflow: 'hidden' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.825rem', textAlign: 'left' }}>
                          <thead>
                            <tr style={{ background: 'var(--admin-bg)', color: 'var(--admin-text-muted)', borderBottom: '1px solid var(--admin-border)' }}>
                              <th style={{ padding: '0.6rem 0.85rem' }}>Product</th>
                              <th style={{ padding: '0.6rem 0.85rem' }}>Unit Price</th>
                              <th style={{ padding: '0.6rem 0.85rem' }}>Qty</th>
                              <th style={{ padding: '0.6rem 0.85rem', textAlign: 'right' }}>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {paymentDetails.order.items.map((item) => (
                              <tr key={item.id} style={{ borderBottom: '1px solid var(--admin-border)' }}>
                                <td style={{ padding: '0.6rem 0.85rem', color: 'var(--admin-text)' }}>
                                  {item.productNameSnapshot}
                                </td>
                                <td style={{ padding: '0.6rem 0.85rem', color: 'var(--admin-text-muted)' }}>
                                  ${item.unitPrice.toFixed(2)}
                                </td>
                                <td style={{ padding: '0.6rem 0.85rem', color: 'var(--admin-text)' }}>
                                  x{item.quantity}
                                </td>
                                <td style={{ padding: '0.6rem 0.85rem', textAlign: 'right', color: '#10b981', fontWeight: 600 }}>
                                  ${item.lineTotal.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid var(--admin-border)',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}>
              {paymentDetails && paymentDetails.status === 'PENDING' && paymentDetails.method.toLowerCase() === 'cod' && (
                <button
                  onClick={() => handleCaptureCod(paymentDetails)}
                  disabled={isMutatingId === paymentDetails.id}
                  style={{
                    padding: '0.6rem 1.15rem',
                    borderRadius: '8px',
                    background: '#10b981',
                    color: '#fff',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                  }}
                >
                  Capture COD Payment
                </button>
              )}
              {paymentDetails && paymentDetails.status === 'PAID' && (
                <button
                  onClick={() => handleRefundPayment(paymentDetails)}
                  disabled={isMutatingId === paymentDetails.id}
                  style={{
                    padding: '0.6rem 1.15rem',
                    borderRadius: '8px',
                    background: '#ef4444',
                    color: '#fff',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                  }}
                >
                  Issue Refund
                </button>
              )}
              <button
                onClick={() => setSelectedPaymentId(null)}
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

export default AdminPaymentsPage;
