// Mirrors the backend DTOs.
import type { Role } from '@/lib/permissions';
import type { Unit } from '@/lib/units';

export interface User { id: number; email: string; fullName: string }
export interface Auth { accessToken: string; user: User }
export interface Business { id: number; name: string; myRole: Role }
export interface Shortage { inventoryId: number; productName: string; required: number; available: number; unit: Unit }
