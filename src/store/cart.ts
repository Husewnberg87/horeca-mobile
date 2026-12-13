import { create } from 'zustand';
import type { Recipe } from '@/api/types';

export type CartLine = { recipeId: number; name: string; price: number; quantity: number };

export const MAX_QUANTITY = 1000;
export const MAX_LINES = 50;

type Cart = {
  owner: string;
  lines: CartLine[];
  ensureOwner: (owner: string) => void;
  add: (recipe: Recipe) => void;
  change: (recipeId: number, delta: number) => void;
  clear: () => void;
};

export const useCart = create<Cart>((set) => ({
  owner: '',
  lines: [],
  // An order never follows the person to another business or account.
  ensureOwner: (owner) => set((s) => (s.owner === owner ? s : { owner, lines: [] })),
  add: (recipe) =>
    set((s) => {
      if (s.lines.some((l) => l.recipeId === recipe.id)) {
        return { lines: s.lines.map((l) => (l.recipeId === recipe.id ? { ...l, quantity: Math.min(l.quantity + 1, MAX_QUANTITY) } : l)) };
      }
      if (s.lines.length >= MAX_LINES) return s;
      return { lines: [...s.lines, { recipeId: recipe.id, name: recipe.name, price: recipe.sellingPrice ?? 0, quantity: 1 }] };
    }),
  change: (recipeId, delta) =>
    set((s) => ({
      lines: s.lines
        .map((l) => (l.recipeId === recipeId ? { ...l, quantity: Math.min(l.quantity + delta, MAX_QUANTITY) } : l))
        .filter((l) => l.quantity > 0),
    })),
  clear: () => set({ lines: [] }),
}));

export const cartTotal = (lines: CartLine[]) => Math.round(lines.reduce((sum, l) => sum + l.price * l.quantity, 0) * 100) / 100;
