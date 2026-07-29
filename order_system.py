# -*- coding: utf-8 -*-
import json
import os
import time
import threading
from datetime import datetime
import menu_data

ORDERS_FILE = "orders.json"

class Order:
    def __init__(self, order_id, customer_name, items, total, status="pending", timestamp=None, estimated_time=None, notes=""):
        self.order_id = order_id
        self.customer_name = customer_name
        self.items = items  # List of dicts: {"menu_item": str, "price": float, "image_path": str, "quantity": int, "size": str, "sugar": str, "ice": str, "addons": list}
        self.total = total
        self.status = status  # pending, preparing, ready, delivered, cancelled
        self.timestamp = timestamp if timestamp else time.time()
        # Estimate: 5 mins per item, min 10 mins, max 30 mins
        self.estimated_time = estimated_time if estimated_time else max(10, min(30, 5 * sum(item.get("quantity", 1) for item in items)))
        self.notes = notes

    def to_dict(self):
        return {
            "order_id": self.order_id,
            "customer_name": self.customer_name,
            "items": self.items,
            "total": self.total,
            "status": self.status,
            "timestamp": self.timestamp,
            "estimated_time": self.estimated_time,
            "notes": self.notes
        }

    @classmethod
    def from_dict(cls, data):
        return cls(
            order_id=data["order_id"],
            customer_name=data["customer_name"],
            items=data["items"],
            total=data["total"],
            status=data["status"],
            timestamp=data["timestamp"],
            estimated_time=data["estimated_time"],
            notes=data.get("notes", "")
        )

class OrderSystem:
    def __init__(self):
        self.orders = {}
        self.lock = threading.Lock()
        self.next_id = 1
        self.load_orders()

    def load_orders(self):
        with self.lock:
            if not os.path.exists(ORDERS_FILE):
                self.orders = {}
                self.next_id = 1
                return
            try:
                with open(ORDERS_FILE, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    self.orders = {int(k): Order.from_dict(v) for k, v in data.items()}
                    if self.orders:
                        self.next_id = max(self.orders.keys()) + 1
                    else:
                        self.next_id = 1
            except Exception as e:
                print(f"Error loading orders: {e}")
                self.orders = {}
                self.next_id = 1

    def save_orders_unlocked(self):
        try:
            with open(ORDERS_FILE, "w", encoding="utf-8") as f:
                json.dump({str(k): v.to_dict() for k, v in self.orders.items()}, f, indent=4, ensure_ascii=False)
        except Exception as e:
            print(f"Error saving orders: {e}")

    def create_order(self, customer_name, cart_items, notes=""):
        """
        cart_items is a list of dicts.
        Each cart_item structure:
        {
            "shop": str,
            "category": str,
            "name": str,
            "size": str,
            "sugar": str,
            "ice": str,
            "addons": list of str,
            "quantity": int
        }
        """
        with self.lock:
            # Resolve items and build complete structures including image paths
            resolved_items = []
            order_total = 0.0

            for item in cart_items:
                shop_slug = item["shop"]
                cat_name = item["category"]
                item_name = item["name"]
                quantity = item.get("quantity", 1)
                size = item.get("size", "Medium")
                sugar = item.get("sugar", "100%")
                ice = item.get("ice", "Normal Ice")
                addons = item.get("addons", [])

                # Find item in menu_data to get price and image path
                shop_data = menu_data.SHOPS.get(shop_slug)
                if not shop_data:
                    raise ValueError(f"Shop '{shop_slug}' not found")
                
                cat_items = shop_data["categories"].get(cat_name)
                if not cat_items:
                    # Search all categories just in case
                    for c_name, c_items in shop_data["categories"].items():
                        for menu_item in c_items:
                            if menu_item["name"] == item_name:
                                cat_items = c_items
                                break
                
                menu_item = None
                if cat_items:
                    for mi in cat_items:
                        if mi["name"] == item_name:
                            menu_item = mi
                            break
                
                if not menu_item:
                    raise ValueError(f"Menu item '{item_name}' not found in shop '{shop_slug}'")

                base_price = menu_item["price"]
                image_path = menu_item["image"]
                
                # Size adjustment
                size_price = menu_data.SIZES.get(size, 0)
                
                # Addons price
                addons_price = sum(menu_data.ADDONS.get(addon, 0) for addon in addons)
                
                unit_price = base_price + size_price + addons_price
                subtotal = unit_price * quantity
                order_total += subtotal

                resolved_items.append({
                    "shop": shop_slug,
                    "shop_name": shop_data["name"],
                    "menu_item": item_name,
                    "price": unit_price,
                    "image_path": image_path,
                    "quantity": quantity,
                    "size": size,
                    "sugar": sugar,
                    "ice": ice,
                    "addons": addons,
                    "subtotal": subtotal,
                    "emoji": menu_item.get("emoji", "🧋")
                })

            order_id = self.next_id
            self.next_id += 1
            
            new_order = Order(
                order_id=order_id,
                customer_name=customer_name,
                items=resolved_items,
                total=order_total,
                status="pending",
                notes=notes
            )
            
            self.orders[order_id] = new_order
            self.save_orders_unlocked()
            return new_order

    def get_all_orders(self):
        with self.lock:
            return list(self.orders.values())

    def get_pending_orders(self):
        with self.lock:
            return [o for o in self.orders.values() if o.status == "pending"]

    def get_active_orders(self):
        # active = pending, preparing, or ready
        with self.lock:
            return [o for o in self.orders.values() if o.status in ("pending", "preparing", "ready")]

    def update_order_status(self, order_id, status):
        valid_statuses = ["pending", "preparing", "ready", "delivered", "cancelled"]
        if status not in valid_statuses:
            raise ValueError(f"Invalid status '{status}'")
            
        with self.lock:
            if order_id not in self.orders:
                return False
            self.orders[order_id].status = status
            self.save_orders_unlocked()
            return True

    def cancel_order(self, order_id):
        with self.lock:
            if order_id not in self.orders:
                return False
            # Only cancel if pending
            if self.orders[order_id].status != "pending":
                return False
            self.orders[order_id].status = "cancelled"
            self.save_orders_unlocked()
            return True

    def get_order_summary(self):
        with self.lock:
            summary = {
                "total_orders": len(self.orders),
                "total_revenue": sum(o.total for o in self.orders.values() if o.status != "cancelled"),
                "revenue_by_shop": {},
                "orders_by_status": {
                    "pending": 0,
                    "preparing": 0,
                    "ready": 0,
                    "delivered": 0,
                    "cancelled": 0
                },
                "popular_items": {}
            }

            for o in self.orders.values():
                summary["orders_by_status"][o.status] += 1
                if o.status == "cancelled":
                    continue
                for item in o.items:
                    shop_name = item["shop_name"]
                    summary["revenue_by_shop"][shop_name] = summary["revenue_by_shop"].get(shop_name, 0.0) + item["subtotal"]
                    
                    item_key = (item["menu_item"], item["emoji"])
                    summary["popular_items"][item_key] = summary["popular_items"].get(item_key, 0) + item["quantity"]

            # Sort popular items
            sorted_popular = sorted(
                [{"name": k[0], "emoji": k[1], "count": v} for k, v in summary["popular_items"].items()],
                key=lambda x: x["count"],
                reverse=True
            )
            summary["popular_items"] = sorted_popular[:10]
            
            return summary
