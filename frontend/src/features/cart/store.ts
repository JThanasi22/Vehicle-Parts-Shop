import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem } from '@/types/api';

interface CartState {
  items: CartItem[];
  warehouseId: number;
  addItem: (item: Omit<CartItem, 'quantity'>, quantity?: number) => void;
  removeItem: (partId: number) => void;
  updateQuantity: (partId: number, quantity: number) => void;
  clear: () => void;
  setWarehouseId: (id: number) => void;
  totalItems: () => number;
  subtotal: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      warehouseId: 1,
      addItem: (item, quantity = 1) => {
        set((state) => {
          const existing = state.items.find((i) => i.partId === item.partId);
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.partId === item.partId
                  ? { ...i, quantity: i.quantity + quantity }
                  : i,
              ),
            };
          }
          return { items: [...state.items, { ...item, quantity }] };
        });
      },
      removeItem: (partId) =>
        set((state) => ({ items: state.items.filter((i) => i.partId !== partId) })),
      updateQuantity: (partId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(partId);
          return;
        }
        set((state) => ({
          items: state.items.map((i) => (i.partId === partId ? { ...i, quantity } : i)),
        }));
      },
      clear: () => set({ items: [] }),
      setWarehouseId: (id) => set({ warehouseId: id }),
      totalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),
      subtotal: () => get().items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0),
    }),
    { name: 'autoservice-cart' },
  ),
);
