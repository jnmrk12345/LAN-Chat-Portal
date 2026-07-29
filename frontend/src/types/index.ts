export interface User {
  id: number;
  username: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  status: 'online' | 'offline';
  isAdmin: boolean;
  role?: string;
  lastSeen?: string;
  createdAt?: string;
  messageCount?: number; // admin view
}

export interface FileAttachment {
  id: number;
  name: string;
  size: number;
  mimeType: string;
}

export interface MessageReaction {
  userId: number;
  username: string;
  displayName: string;
  reaction: string;
}

export interface Message {
  id: number;
  roomId: number;
  content: string;
  messageType: 'text' | 'image' | 'file' | 'food';
  createdAt: string;
  sender: User | null;
  file: FileAttachment | null;
  reactions?: MessageReaction[];
}

export interface Room {
  id: number;
  name: string;
  isGroup: boolean;
  createdBy: number;
  createdAt: string;
  members: User[];
  lastMessage: {
    id: number;
    content: string;
    messageType: 'text' | 'image' | 'file';
    createdAt: string;
    sender: {
      id: number;
      username: string;
      displayName: string;
    } | null;
  } | null;
  messageCount?: number; // admin view
  memberCount?: number;  // admin view
  creatorUsername?: string; // admin view
}

export interface CallSignal {
  roomId: number;
  signal: any;
  from: number;
}

export interface AdminChartsData {
  date: string;
  messages: number;
  users: number;
}

export interface AdminStats {
  totalUsers: number;
  totalRooms: number;
  totalMessages: number;
  totalFiles: number;
  onlineUsersCount: number;
  chartsData: AdminChartsData[];
}

// ============= Food Ordering System Types =============

export interface MenuShop {
  id: number;
  name: string;
  slug: string;
  logoEmoji: string;
  brandColor: string;
  imageKey?: string | null;
}

export interface MenuCategory {
  id: number;
  shopId: number;
  name: string;
  sortOrder: number;
  items: MenuItem[];
}

export interface MenuItem {
  id: number;
  categoryId: number;
  name: string;
  price: number;
  description: string | null;
  imageKey: string | null;
  emoji: string;
  isAvailable: boolean;
  allowSize?: boolean;
  allowSugar?: boolean;
  allowIce?: boolean;
  allowAddons?: boolean;
}

export interface MenuAddon {
  id: number;
  name: string;
  price: number;
  emoji: string;
}

export interface SizeOption {
  name: string;
  priceAdjustment: number;
}

export interface CartItem {
  id: string; // unique cart item id
  menuItem: MenuItem;
  shopName: string;
  shopColor: string;
  quantity: number;
  size: string;
  sugarLevel: string;
  iceLevel: string;
  addons: MenuAddon[];
  unitPrice: number; // calculated: item price + size adj + addons
  subtotal: number;  // unitPrice * quantity
}

export interface OrderItem {
  id: number;
  menuItemId: number;
  itemName: string;
  itemPrice: number;
  quantity: number;
  size: string;
  sugarLevel: string;
  iceLevel: string;
  addons: string;
  addonsPrice: number;
  subtotal: number;
  emoji?: string;
  description?: string | null;
}

export interface Order {
  id: number;
  userId: number;
  customerName: string;
  total: number;
  status: 'pending' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
  notes: string | null;
  adminNote?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface OrderStats {
  totalOrders: number;
  totalRevenue: number;
  ordersByStatus: Record<string, number>;
  popularItems: { name: string; emoji: string; count: number }[];
  revenueByShop: { name: string; revenue: number; color: string }[];
}

export interface MenuData {
  shop: MenuShop;
  categories: MenuCategory[];
}
