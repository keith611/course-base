import React, { useEffect, useState } from 'react'
import * as adminApi from '../adminApi.js'

export default function Purchases() {
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    adminApi.listPurchases({ status, pageSize: 50 }).then(setData).catch((e) => setError(e.message))
  }, [status])

  return (
    <div className="admin-page">
      <div className="section-head" style={{ marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>Purchases</h2>
      </div>

      <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ padding: 9, border: '1px solid var(--paper-line)', borderRadius: 6, marginBottom: 16 }}>
        <option value="">All statuses</option>
        <option value="pending">Pending</option>
        <option value="processing">Processing</option>
        <option value="paid">Paid</option>
        <option value="failed">Failed</option>
        <option value="refunded">Refunded</option>
      </select>

      {error && <p className="form-error">{error}</p>}

      <div className="admin-card" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="admin-table">
          <thead>
            <tr><th>Order</th><th>Email</th><th>Document</th><th>University</th><th>Amount</th><th>Method</th><th>Status</th><th>Date</th></tr>
          </thead>
          <tbody>
            {!data && <tr><td colSpan={8}><div className="skeleton" style={{ height: 40, margin: 8 }} /></td></tr>}
            {data?.results.length === 0 && (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No purchases yet.</td></tr>
            )}
            {data?.results.map((p) => (
              <tr key={p.orderId}>
                <td style={{ fontFamily: 'monospace', fontSize: 12 }}>{p.orderId.slice(0, 8)}</td>
                <td>{p.customerEmail}</td>
                <td>{p.documentTitle}</td>
                <td>{p.universityName}</td>
                <td>${p.amount.toFixed(2)}</td>
                <td>{p.paymentMethod || '—'}</td>
                <td>{p.orderStatus}</td>
                <td>{new Date(p.createdAt).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
