import React, { useEffect, useState } from 'react'
import { DollarSign, FileText, ShoppingBag, Clock } from 'lucide-react'
import { getAnalytics } from '../adminApi.js'

export default function Dashboard() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getAnalytics().then(setData).catch((e) => setError(e.message))
  }, [])

  if (error) return <div className="admin-page"><p className="form-error">{error}</p></div>
  if (!data) return <div className="admin-page"><div className="skeleton" style={{ height: 200 }} /></div>

  const { summary, revenueOverTime, topDocuments, topCategories, topUniversities } = data
  const maxRevenue = Math.max(...revenueOverTime.map((p) => p.value), 1)

  return (
    <div className="admin-page">
      <h2 style={{ marginTop: 0 }}>Dashboard</h2>

      <div className="admin-stat-grid">
        <StatCard icon={<DollarSign size={18} />} label="Total revenue" value={`$${summary.totalRevenue.toFixed(2)}`} />
        <StatCard icon={<ShoppingBag size={18} />} label="Total purchases" value={summary.totalPurchases} />
        <StatCard icon={<FileText size={18} />} label="Published documents" value={`${summary.publishedDocuments} / ${summary.totalDocuments}`} />
        <StatCard icon={<Clock size={18} />} label="Pending payments" value={summary.pendingPayments} />
      </div>

      <div className="admin-stat-grid" style={{ marginTop: 12 }}>
        <StatCard label="Today" value={`$${summary.todayRevenue.toFixed(2)}`} small />
        <StatCard label="This week" value={`$${summary.weekRevenue.toFixed(2)}`} small />
        <StatCard label="This month" value={`$${summary.monthRevenue.toFixed(2)}`} small />
      </div>

      <div className="admin-card" style={{ marginTop: 24 }}>
        <h3 style={{ marginTop: 0 }}>Revenue — last 14 days</h3>
        <div className="admin-bars">
          {revenueOverTime.map((p) => (
            <div key={p.date} className="admin-bar-col" title={`${p.date}: $${p.value.toFixed(2)}`}>
              <div className="admin-bar" style={{ height: `${Math.max((p.value / maxRevenue) * 100, 2)}%` }} />
              <span>{p.date.slice(5)}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-3" style={{ marginTop: 24 }}>
        <TopList title="Top documents" items={topDocuments} />
        <TopList title="Top categories" items={topCategories} />
        <TopList title="Top universities" items={topUniversities} />
      </div>
    </div>
  )
}

function StatCard({ icon, label, value, small }) {
  return (
    <div className="admin-card admin-stat-card">
      {icon && <div className="admin-stat-icon">{icon}</div>}
      <div>
        <div className="admin-stat-value" style={small ? { fontSize: 'var(--step-1)' } : undefined}>{value}</div>
        <div className="admin-stat-label">{label}</div>
      </div>
    </div>
  )
}

function TopList({ title, items }) {
  return (
    <div className="admin-card">
      <h4 style={{ marginTop: 0 }}>{title}</h4>
      {items.length === 0 && <p style={{ fontSize: 'var(--step--1)' }}>No data yet.</p>}
      {items.map((item, i) => (
        <div key={item.label} className="admin-top-row">
          <span>{i + 1}. {item.label}</span>
          <strong>{item.count}</strong>
        </div>
      ))}
    </div>
  )
}
