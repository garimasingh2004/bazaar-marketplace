import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product, quantity = 1, variant = null) => {
        const { items } = get();
        const key = `${product._id}${variant ? `-${variant.value}` : ''}`;
        const existing = items.find(i => i.key === key);

        if (existing) {
          set({
            items: items.map(i =>
              i.key === key ? { ...i, quantity: i.quantity + quantity } : i
            )
          });
        } else {
          set({
            items: [...items, {
              key,
              productId: product._id,
              vendorId: product.vendorId,
              productName: product.name,
              productImage: product.images?.[0]?.url,
              slug: product.slug,
              unitPrice: variant?.price ?? product.price,
              quantity,
              variantName: variant?.name,
              variantValue: variant?.value,
              sku: variant?.sku ?? product.sku,
              stock: variant?.stock ?? product.inventory?.stock
            }]
          });
        }
      },

      updateQuantity: (key, quantity) => {
        if (quantity <= 0) return get().removeItem(key);
        set({ items: get().items.map(i => i.key === key ? { ...i, quantity } : i) });
      },

      removeItem: (key) => set({ items: get().items.filter(i => i.key !== key) }),

      clearCart: () => set({ items: [] }),

      get itemCount() { return get().items.reduce((s, i) => s + i.quantity, 0); },
      get subTotal()  { return get().items.reduce((s, i) => s + i.unitPrice * i.quantity, 0); },
      get isEmpty()   { return get().items.length === 0; }
    }),
    { name: 'bazaar-cart' }
  )
);

export default useCartStore;
