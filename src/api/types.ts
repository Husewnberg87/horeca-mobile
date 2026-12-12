// Mirrors the backend DTOs (horeca-backend/src/main/java/**/dto).
export type Role = 'MANAGER' | 'EMPLOYEE';
export type Unit = 'g' | 'kg' | 'ml' | 'L' | 'pcs';
export type StockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
export type MovementType = 'INITIAL_STOCK' | 'PURCHASE' | 'SALE' | 'MANUAL_ADJUSTMENT' | 'WASTE' | 'RETURN';
export type NotificationType = 'LOW_STOCK' | 'OUT_OF_STOCK' | 'STOCK_RESTORED';

export interface User { id: number; email: string; fullName: string }
export interface Auth { accessToken: string; expiresAt: string; user: User }
export interface Business { id: number; name: string; description?: string; myRole: Role }
export interface Member { userId: number; email: string; fullName: string; role: Role }
export interface Page<T> { content: T[]; page: number; size: number; totalElements: number; totalPages: number }
export interface InventoryItem {
  id: number; productId: number; productName: string; category?: string;
  currentQuantity: number; minimumStockThreshold: number; unit: Unit; status: StockStatus; updatedAt: string;
}
export interface Movement {
  id: number; inventoryId: number; productName: string; movementType: MovementType; quantity: number;
  previousQuantity: number; newQuantity: number; unit: Unit; note?: string; createdBy: number; createdAt: string;
}
export interface Ingredient { id: number; inventoryId: number; productName: string; quantity: number; unit: Unit; quantityInStockUnit: number; stockUnit: Unit }
export interface Recipe { id: number; name: string; description?: string; sellingPrice?: number; active: boolean; ingredients: Ingredient[] }
export interface SaleItem { id: number; recipeId: number; recipeName: string; quantity: number; unitPrice: number; lineTotal: number }
export interface Deduction { inventoryId: number; productName: string; deducted: number; remaining: number; unit: Unit }
export interface Sale { id: number; soldBy: number; totalAmount: number; note?: string; createdAt: string; items: SaleItem[]; deductions: Deduction[] }
export interface Shortage { inventoryId: number; productName: string; required: number; available: number; unit: Unit }
export interface Alert { id: number; inventoryId: number; type: NotificationType; title: string; message: string; read: boolean; createdAt: string }
export interface Overview { totalItems: number; inStock: number; lowStock: number; outOfStock: number }
export interface SalesSummary { salesCount: number; itemsSold: number; totalRevenue: number }
