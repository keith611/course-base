import React, { createContext, useContext, useEffect, useState } from 'react'

const CartContext = createContext(null)
const STORAGE_KEY = 'coursebase-cart'

function readCart() {
    try {
        const savedItems = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || '[]')
        return Array.isArray(savedItems) ? savedItems : []
    } catch {
        return []
    }
}

export function CartProvider({ children }) {
    const [items, setItems] = useState(readCart)

    useEffect(() => {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    }, [items])

    const addItem = (doc) => {
        const item = {
            id: String(doc.id),
            title: doc.title,
            price: Number(doc.price),
            universityName: doc.universityName,
            courseCode: doc.courseCode,
            documentType: doc.documentType,
        }
        setItems((current) => (
            current.some((existing) => String(existing.id) === item.id) ? current : [...current, item]
        ))
    }

    const removeItem = (id) => {
        setItems((current) => current.filter((item) => String(item.id) !== String(id)))
    }

    return (
        <CartContext.Provider value={{ items, addItem, removeItem }}>
            {children}
        </CartContext.Provider>
    )
}

export function useCart() {
    const context = useContext(CartContext)
    if (!context) throw new Error('useCart must be used within CartProvider')
    return context
}