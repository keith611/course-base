import React from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LayoutDashboard, FileText, Building2, Tags, Receipt, MessageSquareText, LogOut } from 'lucide-react'
import { useAdminAuth } from './AdminAuthContext.jsx'

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/documents', label: 'Documents', icon: FileText },
  { to: '/admin/catalog', label: 'Catalog', icon: Building2 },
  { to: '/admin/purchases', label: 'Purchases', icon: Receipt },
  { to: '/admin/reviews', label: 'Reviews', icon: MessageSquareText },
]

export default function AdminLayout() {
  const { admin, logout } = useAdminAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const handleLogout = () => {
    logout()
    navigate('/admin/login')
  }

  return (
    <div className="admin-root">
      <aside className="admin-sidebar">
        <div className="admin-brand">Coursebase <span>Admin</span></div>
        <nav className="admin-nav">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `admin-nav-link ${isActive ? 'active' : ''}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-account">
            <div className="admin-account-name">{admin?.fullName || admin?.email}</div>
            <div className="admin-account-email">{admin?.email}</div>
          </div>
          <button className="btn btn-ghost btn-sm btn-block" onClick={handleLogout}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>
      <main className="admin-main">
        <div className="route-transition" key={pathname}>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
