// Mirrors the backend DTOs.
import type { Role } from '@/lib/permissions';
import type { Unit } from '@/lib/units';

export interface User { id: number; email: string; fullName: string }
export interface Auth { accessToken: string; user: User }
export interface Business { id: number; name: string; myRole: Role; description?: string | null }
export interface Shortage { inventoryId: number; productName: string; required: number; available: number; unit: Unit }
export interface Page<T> { content: T[] }
export interface InventoryItem {
  id: number; productId: number; productName: string; currentQuantity: number; minimumStockThreshold: number;
  unit: Unit; status: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
}
/** `id` is missing on an ingredient that has not been saved yet. */
export interface Ingredient { id?: number; inventoryId: number; productName: string; quantity: number; unit: Unit }
export interface Recipe { id: number; name: string; description?: string; sellingPrice?: number; active: boolean; ingredients: Ingredient[] }
export interface RecipeDraft { name: string; description?: string; sellingPrice: number; ingredients: Ingredient[] }
export interface Product { id: number; name: string; description?: string | null; category?: string | null; baseUnit: Unit }
export type ProductDraft = Omit<Product, 'id'>;
export interface TrackingRequest { productId: number; initialQuantity: number; minimumStockThreshold: number; unit: Unit }
export interface Supplier extends SupplierDraft { id: number; products: { id: number; name: string }[] }
export interface SupplierDraft { name: string; contactPerson?: string | null; phone?: string | null; email?: string | null; address?: string | null; notes?: string | null }
export interface SaleRequest { items: { recipeId: number; quantity: number }[]; note?: string }
export interface Sale {
  id: number; totalAmount: number; createdAt: string;
  items: { id: number; recipeName: string; quantity: number; lineTotal: number }[];
  deductions: { inventoryId: number; productName: string; deducted: number; unit: Unit }[];
}
export type MovementType = 'INITIAL_STOCK' | 'PURCHASE' | 'SALE' | 'MANUAL_ADJUSTMENT' | 'WASTE' | 'RETURN';
export interface Movement {
  id: number; movementType: MovementType; quantity: number; previousQuantity: number; newQuantity: number;
  unit: Unit; note?: string; createdBy: number; createdAt: string;
}
export interface Member { userId: number; fullName: string; email: string; role: Business['myRole'] }
export type StockChange =
  | { kind: 'stock-in' | 'stock-out'; body: { quantity: number; unit: Unit; movementType: MovementType; note?: string } }
  | { kind: 'threshold'; body: { minimumStockThreshold: number; unit: Unit } };
export interface Alert {
  id: number; inventoryId: number; type: 'LOW_STOCK' | 'OUT_OF_STOCK' | 'STOCK_RESTORED';
  title: string; message: string; read: boolean; createdAt: string;
}
export interface TodaySale { id: number; soldBy: number; totalAmount?: number | null; createdAt: string; items: { recipeName: string; quantity: number }[] }
export interface SaleDetail extends TodaySale {
  note?: string | null;
  items: { id: number; recipeName: string; quantity: number; unitPrice?: number | null; lineTotal?: number | null }[];
  deductions: Sale['deductions'];
}
export interface Consumed { inventoryId: number; productName: string; unit: Unit; totalConsumed: number }
export interface Consumption { unit: Unit; totalConsumed: number; daily: { date: string; consumed: number }[] }
export interface LoggedMovement extends Movement { productName: string }
export interface Overview { totalItems: number; inStock: number; lowStock: number; outOfStock: number; items: InventoryItem[] }
