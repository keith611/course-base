import React from 'react'
import { Link } from 'react-router-dom'
import { ShoppingBag, Trash2 } from 'lucide-react'
import { useCart } from '../contexts/CartContext.jsx'

export default function Cart() {
    const { items, removeItem } = useCart()
    const total = items.reduce((sum, item) => sum + Number(item.price), 0)

    return (
        <div className="container section">
            <div className="section-head">
                <div>
                    <h2>Your cart</h2>
                    <p>{items.length} {items.length === 1 ? 'document' : 'documents'}</p>
                </div>
                {items.length > 0 && <Link to="/browse" className="btn btn-ghost">Continue browsing</Link>}
            </div>

            {items.length === 0 ? (
                <div className="empty-state">
                    <ShoppingBag size={32} strokeWidth={1.5} />
                    <h3 style={{ color: 'var(--ink-navy)', marginTop: 12 }}>Your cart is empty</h3>
                    <p>Add a document to keep it here while you browse.</p>
                    <Link to="/browse" className="btn btn-primary">Browse documents</Link>
                </div>
            ) : (
                <div className="cart-layout">
                    <div className="cart-list">
                        {items.map((item) => (
                            <article className="cart-item" key={item.id}>
                                <div className="cart-item-info">
                                    <span className="tag">{item.documentType || 'Document'}</span>
                                    <h3 className="doc-title">{item.title}</h3>
                                    <div className="doc-university">
                                        {[item.universityName, item.courseCode].filter(Boolean).join(' · ')}
                                    </div>
                                </div>
                                <div className="cart-item-actions">
                                    <span className="doc-price">${Number(item.price).toFixed(2)}</span>
                                    <Link className="btn btn-primary btn-sm" to={`/checkout/${encodeURIComponent(item.id)}`}>
                                        Checkout
                                    </Link>
                                    <button
                                        className="cart-remove"
                                        type="button"
                                        aria-label={`Remove ${item.title} from cart`}
                                        onClick={() => removeItem(item.id)}
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>

                    <aside className="summary-card cart-summary">
                        <h3 style={{ marginTop: 0 }}>Cart total</h3>
                        <div className="summary-row">
                            <span>{items.length} {items.length === 1 ? 'document' : 'documents'}</span>
                            <span>${total.toFixed(2)}</span>
                        </div>
                        <div className="summary-total"><span>Total</span><span>${total.toFixed(2)}</span></div>
                        <p style={{ fontSize: 'var(--step--1)', marginTop: 12, marginBottom: 0 }}>
                            Documents are checked out individually.
                        </p>
                    </aside>
                </div>
            )}
        </div>
    )
}