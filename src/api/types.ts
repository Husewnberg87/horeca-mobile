// Mirrors the backend DTOs.
import type { Role } from '@/lib/permissions';
import type { Unit } from '@/lib/units';

export interface User { id: number; email: string; fullName: string }
export interface Auth { accessToken: string; user: User }
export interface Business { id: number; name: string; myRole: Role }
export interface Shortage { inventoryId: number; productName: string; required: number; available: number; unit: Unit }
export interface Page<T> { content: T[] }
export interface InventoryItem {
  id: number; productName: string; currentQuantity: number; minimumStockThreshold: number;
  unit: Unit; status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}
export interface Recipe { id: number; name: string; sellingPrice?: number; ingredients: { inventoryId: number }[] }
export interface SaleRequest { items: { recipeId: number; quantity: number }[]; note?: string }
export interface Sale {
  id: number; totalAmount: number; createdAt: string;
  items: { id: number; recipeName: string; quantity: number; lineTotal: number }[];
  deductions: { inventoryId: number; productName: string; deducted: number; unit: Unit }[];
}
