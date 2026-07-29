# -*- coding: utf-8 -*-
import os
import sys
import time
import math
import winsound
import threading
import tkinter as tk
from tkinter import ttk, messagebox, filedialog
from PIL import Image, ImageTk, ImageDraw
from datetime import datetime

import menu_data
from order_system import OrderSystem, Order


# Dark theme palette matching LAN chat
BG_DARK = "#05050f"
BG_PANEL = "#0c0c24"
BG_CARD = "#121237"
ACCENT_TEAL = "#00f5c8"
ACCENT_PURPLE = "#7a00ff"
ACCENT_BLUE = "#00d4ff"
TEXT_WHITE = "#ffffff"
TEXT_GRAY = "#8f8fad"
TEXT_GREEN = "#2ecc71"
TEXT_YELLOW = "#f1c40f"
TEXT_RED = "#e74c3c"

STATUS_COLORS = {
    "pending": "#f1c40f",      # Yellow
    "preparing": "#3498db",    # Blue
    "ready": "#2ecc71",        # Green
    "delivered": "#7f8c8d",    # Gray
    "cancelled": "#e74c3c"     # Red
}

class ToolTip:
    def __init__(self, widget, text):
        self.widget = widget
        self.text = text
        self.tip_window = None
        self.widget.bind("<Enter>", self.show_tip)
        self.widget.bind("<Leave>", self.hide_tip)

    def show_tip(self, event=None):
        if self.tip_window or not self.text:
            return
        x, y, cx, cy = self.widget.bbox("insert")
        x = x + self.widget.winfo_rootx() + 25
        y = y + self.widget.winfo_rooty() + 20
        self.tip_window = tw = tk.Toplevel(self.widget)
        tw.wm_overrideredirect(True)
        tw.wm_geometry(f"+{x}+{y}")
        label = tk.Label(tw, text=self.text, justify=tk.LEFT,
                         background="#ffffe0", relief=tk.SOLID, borderwidth=1,
                         font=("Arial", "8", "normal"))
        label.pack(ipadx=1)

    def hide_tip(self, event=None):
        tw = self.tip_window
        self.tip_window = None
        if tw:
            tw.destroy()

class FoodOrderingApp(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title("LanChat Premium Food & Beverage Ordering System")
        self.geometry("1200x800")
        self.minsize(1200, 800)
        self.configure(bg=BG_DARK)

        # Initialize Order System
        self.order_system = OrderSystem()
        
        # Image Cache
        self.image_cache = {}
        self.photo_cache = {}
        
        # Shopping Cart State (List of dicts representing customized items)
        self.cart = []
        self.favorites = set()
        
        # Current active view ("customer" or "admin")
        self.current_view = "customer"
        
        # Admin authentication state
        self.is_admin_authenticated = False
        self.admin_sub_view = "orders"
        self.editor_selected_shop = None
        self.editor_selected_category = None
        
        # Selected Shop slug for menu
        self.selected_shop_slug = "coco"
        self.search_query = ""
        
        # Set up styles
        self.setup_styles()
        
        # Main Layout container
        self.main_container = tk.Frame(self, bg=BG_DARK)
        self.main_container.pack(fill=tk.BOTH, expand=True)
        
        # Show Customer View by default
        self.show_customer_view()
        
        # Start sound notifier / poll thread for admin new orders
        self.last_order_count = len(self.order_system.orders)
        self.stop_threads = False
        self.poll_thread = threading.Thread(target=self.poll_new_orders, daemon=True)
        self.poll_thread.start()

    def get_image(self, path, size=(150, 150)):
        key = (path, size)
        if key in self.photo_cache:
            return self.photo_cache[key]
        
        try:
            if not os.path.exists(path):
                # Try relative paths
                test_path = os.path.join(os.path.dirname(__file__), path)
                if os.path.exists(test_path):
                    path = test_path
                else:
                    raise FileNotFoundError(f"Missing {path}")
                    
            img = Image.open(path)
            img = img.resize(size, Image.Resampling.LANCZOS)
            photo = ImageTk.PhotoImage(img)
            self.photo_cache[key] = photo
            return photo
        except Exception as e:
            # Generate fallback solid color image with letter
            fallback = Image.new("RGBA", size, color="#34495e")
            draw = ImageDraw_Draw_Fallback(fallback)
            draw.rectangle([0, 0, size[0]-1, size[1]-1], outline="white", width=2)
            photo = ImageTk.PhotoImage(fallback)
            self.photo_cache[key] = photo
            return photo

    def setup_styles(self):
        style = ttk.Style()
        style.theme_use("clam")
        
        # Configure common widget styles
        style.configure("TFrame", background=BG_DARK)
        style.configure("Panel.TFrame", background=BG_PANEL)
        style.configure("Card.TFrame", background=BG_CARD)
        
        style.configure("TLabel", background=BG_DARK, foreground=TEXT_WHITE, font=("Inter", 10))
        style.configure("Panel.TLabel", background=BG_PANEL, foreground=TEXT_WHITE, font=("Inter", 10))
        style.configure("Header.TLabel", font=("Inter", 16, "bold"), foreground=ACCENT_TEAL)
        style.configure("Subheader.TLabel", font=("Inter", 12, "bold"), foreground=TEXT_WHITE)
        
        style.configure("TButton", font=("Inter", 9, "bold"), background=ACCENT_TEAL, foreground=BG_DARK, borderwidth=0)
        style.map("TButton",
                  background=[("active", ACCENT_BLUE), ("disabled", BG_CARD)],
                  foreground=[("active", BG_DARK), ("disabled", TEXT_GRAY)])
                  
        style.configure("Tab.TButton", font=("Inter", 10, "bold"), background=BG_PANEL, foreground=TEXT_GRAY, borderwidth=0)
        style.map("Tab.TButton",
                  background=[("selected", ACCENT_TEAL), ("active", BG_CARD)],
                  foreground=[("selected", BG_DARK), ("active", TEXT_WHITE)])

    def clear_container(self):
        for widget in self.main_container.winfo_children():
            widget.destroy()

    def show_customer_view(self):
        self.current_view = "customer"
        self.clear_container()
        
        # Navigation Bar
        navbar = tk.Frame(self.main_container, bg=BG_PANEL, height=60)
        navbar.pack(fill=tk.X, side=tk.TOP)
        navbar.pack_propagate(False)
        
        logo_label = tk.Label(navbar, text="🛒 lanchat order", font=("Inter", 14, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL)
        logo_label.pack(side=tk.LEFT, padx=20)
        
        # Tab Buttons
        chat_btn = tk.Button(navbar, text="💬 Chat Area", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_GRAY, 
                             bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                             command=self.on_switch_to_chat)
        chat_btn.pack(side=tk.LEFT, padx=10, fill=tk.Y)
        
        order_tab = tk.Frame(navbar, bg=ACCENT_TEAL, width=120)
        order_tab.pack(side=tk.LEFT, padx=5, fill=tk.Y)
        order_tab_lbl = tk.Label(order_tab, text="🛒 Order Food", font=("Inter", 10, "bold"), bg=ACCENT_TEAL, fg=BG_DARK)
        order_tab_lbl.pack(expand=True)
        
        admin_btn = tk.Button(navbar, text="🔒 Admin Dashboard", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_GRAY,
                              bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                              command=self.show_admin_login)
        admin_btn.pack(side=tk.LEFT, padx=10, fill=tk.Y)
        
        # Right Side of Navbar (Search & Cart Summary)
        cart_summary_btn = tk.Button(navbar, text=f"Cart: {len(self.cart)} items", font=("Inter", 9, "bold"), 
                                     bg=ACCENT_PURPLE, fg=TEXT_WHITE, bd=0, padx=15,
                                     command=self.toggle_cart_sidebar)
        cart_summary_btn.pack(side=tk.RIGHT, padx=20, pady=12)
        
        # Search Entry
        search_frame = tk.Frame(navbar, bg=BG_PANEL)
        search_frame.pack(side=tk.RIGHT, padx=20, pady=12)
        search_lbl = tk.Label(search_frame, text="🔍", bg=BG_PANEL, fg=TEXT_GRAY)
        search_lbl.pack(side=tk.LEFT)
        self.search_ent = tk.Entry(search_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, 
                                   bd=0, width=20, font=("Inter", 10))
        self.search_ent.pack(side=tk.LEFT, padx=5, ipady=3)
        self.search_ent.bind("<KeyRelease>", self.on_search_key)
        
        # Main Split Content Pane
        self.content_pane = tk.Frame(self.main_container, bg=BG_DARK)
        self.content_pane.pack(fill=tk.BOTH, expand=True)
        
        # Left Side (Shop Select + Menu Cards)
        self.menu_section = tk.Frame(self.content_pane, bg=BG_DARK)
        self.menu_section.pack(fill=tk.BOTH, expand=True, side=tk.LEFT)
        
        # Right Side (Cart Sidebar, hidden by default or toggleable)
        self.cart_sidebar = None
        self.is_cart_visible = False
        
        self.render_shop_selection()
        self.render_menu_grid()

    def on_switch_to_chat(self):
        messagebox.showinfo("Navigation", "Returning to LanChat Web interface at http://localhost:3001")

    def on_search_key(self, event):
        self.search_query = self.search_ent.get().strip().lower()
        self.render_menu_grid()

    def render_shop_selection(self):
        self.shop_bar = tk.Frame(self.menu_section, bg=BG_PANEL, height=80)
        self.shop_bar.pack(fill=tk.X, side=tk.TOP, padx=15, pady=10)
        self.shop_bar.pack_propagate(False)
        
        lbl = tk.Label(self.shop_bar, text="Select Shop:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_GRAY)
        lbl.pack(side=tk.LEFT, padx=15)
        
        for slug, shop in menu_data.SHOPS.items():
            is_selected = (slug == self.selected_shop_slug)
            bg_col = shop["brand_color"] if is_selected else BG_DARK
            fg_col = TEXT_WHITE if is_selected else TEXT_GRAY
            
            btn_frame = tk.Frame(self.shop_bar, bg=bg_col, bd=1, relief=tk.RAISED)
            btn_frame.pack(side=tk.LEFT, padx=10, pady=15, fill=tk.Y)
            
            # Load logo thumbnail
            logo_photo = self.get_image(shop["logo_image"], size=(30, 30))
            
            btn = tk.Button(btn_frame, text=f" {shop['logo_emoji']} {shop['name']}", image=logo_photo, compound=tk.LEFT,
                            font=("Inter", 10, "bold"), bg=bg_col, fg=fg_col, bd=0, padx=10,
                            activebackground=shop["brand_color"], activeforeground=TEXT_WHITE,
                            command=lambda s=slug: self.select_shop(s))
            btn.image = logo_photo
            btn.pack(fill=tk.BOTH, expand=True)

    def select_shop(self, slug):
        self.selected_shop_slug = slug
        self.render_shop_selection()
        self.render_menu_grid()

    def render_menu_grid(self):
        # Clear existing menu area if any
        if hasattr(self, 'menu_canvas_frame'):
            self.menu_canvas_frame.destroy()
            
        self.menu_canvas_frame = tk.Frame(self.menu_section, bg=BG_DARK)
        self.menu_canvas_frame.pack(fill=tk.BOTH, expand=True, padx=15, pady=5)
        
        canvas = tk.Canvas(self.menu_canvas_frame, bg=BG_DARK, bd=0, highlightthickness=0)
        v_scrollbar = ttk.Scrollbar(self.menu_canvas_frame, orient=tk.VERTICAL, command=canvas.yview)
        
        scrollable_frame = tk.Frame(canvas, bg=BG_DARK)
        scrollable_frame.bind(
            "<Configure>",
            lambda e: canvas.configure(
                scrollregion=canvas.bbox("all")
            )
        )
        
        canvas.create_window((0, 0), window=scrollable_frame, anchor="nw")
        canvas.configure(yscrollcommand=v_scrollbar.set)
        
        # Mousewheel scrolling
        def _on_mousewheel(event):
            canvas.yview_scroll(int(-1*(event.delta/120)), "units")
        canvas.bind_all("<MouseWheel>", _on_mousewheel)
        
        canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        v_scrollbar.pack(side=tk.RIGHT, fill=tk.Y)
        
        # Load Selected Shop Menu
        shop = menu_data.SHOPS.get(self.selected_shop_slug)
        if not shop:
            return
            
        row_idx = 0
        for category, items in shop["categories"].items():
            # Filter items based on query
            filtered_items = []
            for item in items:
                if not self.search_query or self.search_query in item["name"].lower():
                    filtered_items.append(item)
                    
            if not filtered_items:
                continue
                
            # Category Header
            cat_frame = tk.Frame(scrollable_frame, bg=BG_DARK)
            cat_frame.grid(row=row_idx, column=0, columnspan=4, sticky="ew", pady=(15, 5))
            
            indicator = tk.Frame(cat_frame, bg=shop["brand_color"], width=6, height=24)
            indicator.pack(side=tk.LEFT)
            
            cat_lbl = tk.Label(cat_frame, text=f"  {category.upper()}", font=("Inter", 12, "bold"), bg=BG_DARK, fg=TEXT_WHITE)
            cat_lbl.pack(side=tk.LEFT)
            
            row_idx += 1
            
            # Grid of Item Cards
            col_idx = 0
            for item in filtered_items:
                # Wrap columns at 3 cards
                if col_idx >= 3:
                    col_idx = 0
                    row_idx += 1
                    
                self.create_item_card(scrollable_frame, item, category, shop, row_idx, col_idx)
                col_idx += 1
                
            row_idx += 1

    def create_item_card(self, parent, item, category, shop, r, c):
        card = tk.Frame(parent, bg=BG_CARD, bd=1, relief=tk.FLAT, padx=10, pady=10)
        card.grid(row=r, column=c, padx=10, pady=10, sticky="nsew")
        
        # Hover Effect
        def on_enter(event):
            card.config(bg="#1b1b4c", highlightbackground=ACCENT_TEAL, highlightthickness=1)
        def on_leave(event):
            card.config(bg=BG_CARD, highlightthickness=0)
            
        card.bind("<Enter>", on_enter)
        card.bind("<Leave>", on_leave)
        
        # Thumbnail Image (150x150)
        photo = self.get_image(item["image"], size=(120, 120))
        img_lbl = tk.Label(card, image=photo, bg=BG_CARD)
        img_lbl.image = photo
        img_lbl.pack(fill=tk.X, expand=True, pady=5)
        
        # Name
        name_lbl = tk.Label(card, text=item["name"], font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE, justify=tk.CENTER, wraplength=150)
        name_lbl.pack(pady=2)
        
        # Price in green
        price_lbl = tk.Label(card, text=f"₱{item['price']}", font=("Inter", 11, "bold"), bg=BG_CARD, fg=TEXT_GREEN)
        price_lbl.pack(pady=2)
        
        # Add to Cart Button
        add_btn = tk.Button(card, text="Add to Cart", font=("Inter", 9, "bold"), 
                            bg=shop["brand_color"], fg=TEXT_WHITE, bd=0, pady=6, cursor="hand2",
                            command=lambda: self.show_customize_popup(item, category, shop))
        add_btn.pack(fill=tk.X, pady=5)

    def show_customize_popup(self, item, category, shop):
        popup = tk.Toplevel(self)
        popup.title(f"Customize - {item['name']}")
        popup.geometry("450x650")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        popup.grab_set()
        
        # Header Info
        header_frame = tk.Frame(popup, bg=shop["brand_color"], pady=15)
        header_frame.pack(fill=tk.X)
        
        lbl_name = tk.Label(header_frame, text=item["name"], font=("Inter", 14, "bold"), bg=shop["brand_color"], fg=TEXT_WHITE)
        lbl_name.pack()
        lbl_shop = tk.Label(header_frame, text=shop["name"], font=("Inter", 10), bg=shop["brand_color"], fg=TEXT_WHITE)
        lbl_shop.pack()
        
        scroll_frame = tk.Frame(popup, bg=BG_PANEL)
        scroll_frame.pack(fill=tk.BOTH, expand=True, padx=20, pady=10)
        
        # Image
        photo = self.get_image(item["image"], size=(100, 100))
        img_lbl = tk.Label(scroll_frame, image=photo, bg=BG_PANEL)
        img_lbl.image = photo
        img_lbl.pack(pady=10)
        
        # Size Option
        tk.Label(scroll_frame, text="Select Size:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(anchor="w", pady=(10, 5))
        size_var = tk.StringVar(value="Medium")
        size_frame = tk.Frame(scroll_frame, bg=BG_PANEL)
        size_frame.pack(fill=tk.X)
        
        for size_name, extra_price in menu_data.SIZES.items():
            text = f"{size_name} (+₱{extra_price})" if extra_price > 0 else size_name
            rbtn = tk.Radiobutton(size_frame, text=text, variable=size_var, value=size_name,
                                  bg=BG_PANEL, fg=TEXT_WHITE, selectcolor=BG_DARK, activebackground=BG_PANEL, activeforeground=TEXT_WHITE)
            rbtn.pack(side=tk.LEFT, padx=10)
            
        # Sugar Level dropdown
        tk.Label(scroll_frame, text="Sugar Level:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(anchor="w", pady=(10, 5))
        sugar_var = tk.StringVar(value="100%")
        sugar_dd = ttk.Combobox(scroll_frame, textvariable=sugar_var, values=menu_data.SUGAR_LEVELS, state="readonly", width=15)
        sugar_dd.pack(anchor="w")
        
        # Ice Level dropdown
        tk.Label(scroll_frame, text="Ice Level:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(anchor="w", pady=(10, 5))
        ice_var = tk.StringVar(value="Normal Ice")
        ice_dd = ttk.Combobox(scroll_frame, textvariable=ice_var, values=menu_data.ICE_LEVELS, state="readonly", width=15)
        ice_dd.pack(anchor="w")
        
        # Toppings checkboxes
        tk.Label(scroll_frame, text="Toppings / Add-ons:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(anchor="w", pady=(10, 5))
        addon_vars = {}
        addon_frame = tk.Frame(scroll_frame, bg=BG_PANEL)
        addon_frame.pack(fill=tk.BOTH, expand=True)
        
        # Arrange checkboxes in a 2-column grid
        addon_items = list(menu_data.ADDONS.items())
        for idx, (addon_name, addon_price) in enumerate(addon_items):
            r = idx // 2
            c = idx % 2
            var = tk.BooleanVar()
            addon_vars[addon_name] = var
            chk = tk.Checkbutton(addon_frame, text=f"{addon_name} (+₱{addon_price})", variable=var,
                                 bg=BG_PANEL, fg=TEXT_WHITE, selectcolor=BG_DARK, activebackground=BG_PANEL, activeforeground=TEXT_WHITE)
            chk.grid(row=r, column=c, sticky="w", padx=5, pady=2)
            
        # Quantity selector
        qty_frame = tk.Frame(scroll_frame, bg=BG_PANEL)
        qty_frame.pack(pady=15)
        
        tk.Label(qty_frame, text="Qty: ", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_WHITE).pack(side=tk.LEFT)
        qty_val = tk.IntVar(value=1)
        
        def adjust_qty(delta):
            n = qty_val.get() + delta
            if n >= 1:
                qty_val.set(n)
                
        minus_btn = tk.Button(qty_frame, text="-", font=("Inter", 10, "bold"), bg=BG_DARK, fg=TEXT_WHITE, bd=0, width=3,
                              command=lambda: adjust_qty(-1))
        minus_btn.pack(side=tk.LEFT, padx=5)
        
        qty_lbl = tk.Label(qty_frame, textvariable=qty_val, font=("Inter", 12, "bold"), bg=BG_PANEL, fg=TEXT_WHITE, width=4)
        qty_lbl.pack(side=tk.LEFT)
        
        plus_btn = tk.Button(qty_frame, text="+", font=("Inter", 10, "bold"), bg=BG_DARK, fg=TEXT_WHITE, bd=0, width=3,
                             command=lambda: adjust_qty(1))
        plus_btn.pack(side=tk.LEFT, padx=5)
        
        # Confirm Button
        def add_to_cart_confirm():
            selected_addons = [name for name, var in addon_vars.items() if var.get()]
            cart_item = {
                "shop": shop["slug"],
                "category": category,
                "name": item["name"],
                "size": size_var.get(),
                "sugar": sugar_var.get(),
                "ice": ice_var.get(),
                "addons": selected_addons,
                "quantity": qty_val.get()
            }
            self.cart.append(cart_item)
            popup.destroy()
            self.show_customer_view()
            self.toggle_cart_sidebar(force_open=True)
            
        confirm_btn = tk.Button(popup, text="Add to Shopping Cart", font=("Inter", 11, "bold"), 
                                bg=shop["brand_color"], fg=TEXT_WHITE, bd=0, pady=12,
                                command=add_to_cart_confirm)
        confirm_btn.pack(fill=tk.X, side=tk.BOTTOM)

    def toggle_cart_sidebar(self, force_open=False):
        if self.is_cart_visible and not force_open:
            # Hide
            if self.cart_sidebar:
                self.cart_sidebar.destroy()
                self.cart_sidebar = None
            self.is_cart_visible = False
        else:
            # Show
            if self.cart_sidebar:
                self.cart_sidebar.destroy()
                
            self.is_cart_visible = True
            self.cart_sidebar = tk.Frame(self.content_pane, bg=BG_PANEL, width=320)
            self.cart_sidebar.pack(fill=tk.Y, side=tk.RIGHT)
            self.cart_sidebar.pack_propagate(False)
            
            # Header
            header = tk.Frame(self.cart_sidebar, bg=BG_CARD, height=50)
            header.pack(fill=tk.X)
            header.pack_propagate(False)
            
            title = tk.Label(header, text="🛒 Shopping Cart", font=("Inter", 11, "bold"), bg=BG_CARD, fg=ACCENT_TEAL)
            title.pack(side=tk.LEFT, padx=15)
            
            close_btn = tk.Button(header, text="✕", font=("Inter", 10), bg=BG_CARD, fg=TEXT_GRAY, bd=0, padx=10,
                                  command=self.toggle_cart_sidebar)
            close_btn.pack(side=tk.RIGHT, fill=tk.Y)
            
            # Cart list scrollable
            cart_list = tk.Frame(self.cart_sidebar, bg=BG_PANEL)
            cart_list.pack(fill=tk.BOTH, expand=True, padx=10, pady=10)
            
            canvas = tk.Canvas(cart_list, bg=BG_PANEL, bd=0, highlightthickness=0)
            v_scrollbar = ttk.Scrollbar(cart_list, orient=tk.VERTICAL, command=canvas.yview)
            scroll_frame = tk.Frame(canvas, bg=BG_PANEL)
            
            scroll_frame.bind(
                "<Configure>",
                lambda e: canvas.configure(scrollregion=canvas.bbox("all"))
            )
            canvas.create_window((0, 0), window=scroll_frame, anchor="nw")
            canvas.configure(yscrollcommand=v_scrollbar.set)
            
            canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
            v_scrollbar.pack(side=tk.RIGHT, fill=tk.Y)
            
            if not self.cart:
                empty_lbl = tk.Label(scroll_frame, text="Your cart is empty.", font=("Inter", 9, "italic"), bg=BG_PANEL, fg=TEXT_GRAY)
                empty_lbl.pack(pady=20, padx=20)
            else:
                running_total = 0.0
                for idx, item in enumerate(self.cart):
                    shop_data = menu_data.SHOPS[item["shop"]]
                    # Find price in menu_data
                    menu_item = next(x for x in shop_data["categories"][item["category"]] if x["name"] == item["name"])
                    unit_price = menu_item["price"] + menu_data.SIZES[item["size"]] + sum(menu_data.ADDONS[a] for a in item["addons"])
                    subtotal = unit_price * item["quantity"]
                    running_total += subtotal
                    
                    item_frame = tk.Frame(scroll_frame, bg=BG_CARD, bd=1, relief=tk.FLAT, padx=8, pady=8)
                    item_frame.pack(fill=tk.X, pady=5)
                    
                    # 50x50 Thumbnail next to cart entry
                    thumb_photo = self.get_image(menu_item["image"], size=(40, 40))
                    t_lbl = tk.Label(item_frame, image=thumb_photo, bg=BG_CARD)
                    t_lbl.image = thumb_photo
                    t_lbl.pack(side=tk.LEFT, padx=(0, 5))
                    
                    details_frame = tk.Frame(item_frame, bg=BG_CARD)
                    details_frame.pack(side=tk.LEFT, fill=tk.X, expand=True)
                    
                    name_lbl = tk.Label(details_frame, text=item["name"], font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_WHITE)
                    name_lbl.pack(anchor="w")
                    
                    opt_text = f"{item['size']} | Sugar: {item['sugar']} | Ice: {item['ice']}"
                    opt_lbl = tk.Label(details_frame, text=opt_text, font=("Inter", 7), bg=BG_CARD, fg=TEXT_GRAY)
                    opt_lbl.pack(anchor="w")
                    
                    if item["addons"]:
                        add_text = "Addons: " + ", ".join(item["addons"])
                        add_lbl = tk.Label(details_frame, text=add_text, font=("Inter", 7), bg=BG_CARD, fg=TEXT_GRAY)
                        add_lbl.pack(anchor="w")
                        
                    price_text = f"₱{subtotal:.2f} ({item['quantity']}x)"
                    price_lbl = tk.Label(details_frame, text=price_text, font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GREEN)
                    price_lbl.pack(anchor="w")
                    
                    del_btn = tk.Button(item_frame, text="✕", font=("Inter", 9), bg=BG_CARD, fg=TEXT_RED, bd=0,
                                        command=lambda i=idx: self.remove_cart_item(i))
                    del_btn.pack(side=tk.RIGHT)
                    
            # Footer Area with Checkout and Clear Cart
            footer = tk.Frame(self.cart_sidebar, bg=BG_CARD, height=120)
            footer.pack(fill=tk.X, side=tk.BOTTOM)
            footer.pack_propagate(False)
            
            # Running total
            total_lbl = tk.Label(footer, text="Running Total:", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE)
            total_lbl.pack(anchor="w", padx=15, pady=(10, 2))
            
            total_val = tk.Label(footer, text=f"₱{self.calculate_cart_total():.2f}", font=("Inter", 16, "bold"), bg=BG_CARD, fg=ACCENT_TEAL)
            total_val.pack(anchor="w", padx=15)
            
            btn_frame = tk.Frame(footer, bg=BG_CARD)
            btn_frame.pack(fill=tk.X, padx=10, pady=5)
            
            clear_btn = tk.Button(btn_frame, text="Clear Cart", font=("Inter", 9, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0,
                                  command=self.clear_cart)
            clear_btn.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=5)
            
            checkout_btn = tk.Button(btn_frame, text="Checkout", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0,
                                     command=self.show_checkout_dialog)
            checkout_btn.pack(side=tk.RIGHT, fill=tk.BOTH, expand=True, padx=5)

    def calculate_cart_total(self):
        total = 0.0
        for item in self.cart:
            shop_data = menu_data.SHOPS[item["shop"]]
            menu_item = next(x for x in shop_data["categories"][item["category"]] if x["name"] == item["name"])
            unit_price = menu_item["price"] + menu_data.SIZES[item["size"]] + sum(menu_data.ADDONS[a] for a in item["addons"])
            total += unit_price * item["quantity"]
        return total

    def remove_cart_item(self, idx):
        if 0 <= idx < len(self.cart):
            self.cart.pop(idx)
            self.show_customer_view()
            self.toggle_cart_sidebar(force_open=True)

    def clear_cart(self):
        self.cart = []
        self.show_customer_view()
        self.toggle_cart_sidebar(force_open=True)

    def show_checkout_dialog(self):
        if not self.cart:
            messagebox.showerror("Checkout", "Your cart is empty.")
            return
            
        dialog = tk.Toplevel(self)
        dialog.title("Checkout Summary")
        dialog.geometry("500x650")
        dialog.configure(bg=BG_PANEL)
        dialog.transient(self)
        dialog.grab_set()
        
        tk.Label(dialog, text="Order Summary", font=("Inter", 14, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        # Scrollable summary list
        list_frame = tk.Frame(dialog, bg=BG_PANEL)
        list_frame.pack(fill=tk.BOTH, expand=True, padx=20, pady=10)
        
        canvas = tk.Canvas(list_frame, bg=BG_PANEL, bd=0, highlightthickness=0)
        v_scrollbar = ttk.Scrollbar(list_frame, orient=tk.VERTICAL, command=canvas.yview)
        scroll_frame = tk.Frame(canvas, bg=BG_PANEL)
        
        scroll_frame.bind(
            "<Configure>",
            lambda e: canvas.configure(scrollregion=canvas.bbox("all"))
        )
        canvas.create_window((0, 0), window=scroll_frame, anchor="nw")
        canvas.configure(yscrollcommand=v_scrollbar.set)
        
        canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        v_scrollbar.pack(side=tk.RIGHT, fill=tk.Y)
        
        for item in self.cart:
            shop_data = menu_data.SHOPS[item["shop"]]
            menu_item = next(x for x in shop_data["categories"][item["category"]] if x["name"] == item["name"])
            unit_price = menu_item["price"] + menu_data.SIZES[item["size"]] + sum(menu_data.ADDONS[a] for a in item["addons"])
            subtotal = unit_price * item["quantity"]
            
            item_frame = tk.Frame(scroll_frame, bg=BG_CARD, bd=1, relief=tk.FLAT, padx=8, pady=8)
            item_frame.pack(fill=tk.X, pady=5)
            
            # Thumbnail image (50x50px)
            thumb = self.get_image(menu_item["image"], size=(50, 50))
            t_lbl = tk.Label(item_frame, image=thumb, bg=BG_CARD)
            t_lbl.image = thumb
            t_lbl.pack(side=tk.LEFT, padx=(0, 5))
            
            details = tk.Frame(item_frame, bg=BG_CARD)
            details.pack(side=tk.LEFT, fill=tk.X, expand=True)
            
            tk.Label(details, text=item["name"], font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(anchor="w")
            
            opt_text = f"{item['size']} | Sugar: {item['sugar']} | Ice: {item['ice']}"
            if item["addons"]:
                opt_text += f"\nAddons: {', '.join(item['addons'])}"
            tk.Label(details, text=opt_text, font=("Inter", 7), bg=BG_CARD, fg=TEXT_GRAY, justify=tk.LEFT).pack(anchor="w")
            
            price_text = f"₱{subtotal:.2f} ({item['quantity']}x)"
            tk.Label(details, text=price_text, font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GREEN).pack(anchor="w")
            
        # Customer Name input
        name_frame = tk.Frame(dialog, bg=BG_PANEL)
        name_frame.pack(fill=tk.X, padx=20, pady=10)
        
        tk.Label(name_frame, text="Customer Name:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w", pady=2)
        name_ent = tk.Entry(name_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        name_ent.pack(fill=tk.X, ipady=6)
        name_ent.insert(0, "Guest User")
        
        # Notes input
        notes_frame = tk.Frame(dialog, bg=BG_PANEL)
        notes_frame.pack(fill=tk.X, padx=20, pady=10)
        
        tk.Label(notes_frame, text="Add Notes (Optional):", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w", pady=2)
        notes_ent = tk.Entry(notes_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        notes_ent.pack(fill=tk.X, ipady=6)
        
        # Total
        total_frame = tk.Frame(dialog, bg=BG_PANEL)
        total_frame.pack(fill=tk.X, padx=20, pady=10)
        
        tk.Label(total_frame, text="Total Amount:", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_WHITE).pack(side=tk.LEFT)
        total_lbl = tk.Label(total_frame, text=f"₱{self.calculate_cart_total():.2f}", font=("Inter", 14, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL)
        total_lbl.pack(side=tk.RIGHT)
        
        # Buttons
        btn_frame = tk.Frame(dialog, bg=BG_PANEL, height=50)
        btn_frame.pack(fill=tk.X, side=tk.BOTTOM, padx=20, pady=20)
        
        def confirm_checkout():
            c_name = name_ent.get().strip()
            if not c_name:
                messagebox.showerror("Checkout", "Customer Name is required.")
                return
                
            try:
                new_order = self.order_system.create_order(
                    customer_name=c_name,
                    cart_items=self.cart,
                    notes=notes_ent.get().strip()
                )
                messagebox.showinfo("Order Placed", f"Success! Order #{new_order.order_id} has been submitted.\nEstimated Time: {new_order.estimated_time} mins.")
                self.cart = []
                dialog.destroy()
                self.show_customer_view()
            except Exception as e:
                messagebox.showerror("Checkout Error", str(e))
                
        cancel_btn = tk.Button(btn_frame, text="Cancel", font=("Inter", 10, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0, width=15,
                               command=dialog.destroy)
        cancel_btn.pack(side=tk.LEFT, fill=tk.Y, padx=5)
        
        confirm_btn = tk.Button(btn_frame, text="Confirm Order", font=("Inter", 10, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=20,
                                command=confirm_checkout)
        confirm_btn.pack(side=tk.RIGHT, fill=tk.Y, padx=5)

    def show_admin_login(self):
        if self.is_admin_authenticated:
            self.show_admin_dashboard()
            return
            
        dialog = tk.Toplevel(self)
        dialog.title("Admin Authentication")
        dialog.geometry("350x220")
        dialog.configure(bg=BG_PANEL)
        dialog.transient(self)
        dialog.grab_set()
        
        tk.Label(dialog, text="🔒 Admin Portal", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        tk.Label(dialog, text="Enter Admin Password:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack()
        pass_ent = tk.Entry(dialog, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10), show="*")
        pass_ent.pack(pady=10, ipady=5, width=200)
        pass_ent.focus()
        
        def try_login():
            if pass_ent.get() == "admin123":
                self.is_admin_authenticated = True
                dialog.destroy()
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Auth Error", "Invalid password.")
                
        btn = tk.Button(dialog, text="Authenticate", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=15,
                        command=try_login)
        btn.pack(pady=10)

    def show_admin_dashboard(self):
        self.current_view = "admin"
        self.clear_container()
        
        # Navigation Bar
        navbar = tk.Frame(self.main_container, bg=BG_PANEL, height=60)
        navbar.pack(fill=tk.X, side=tk.TOP)
        navbar.pack_propagate(False)
        
        logo_label = tk.Label(navbar, text="🛡️ admin portal", font=("Inter", 14, "bold"), bg=BG_PANEL, fg=TEXT_YELLOW)
        logo_label.pack(side=tk.LEFT, padx=20)
        
        customer_btn = tk.Button(navbar, text="🛒 Customer Shop", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_GRAY, 
                                 bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                                 command=self.show_customer_view)
        customer_btn.pack(side=tk.LEFT, padx=10, fill=tk.Y)
        
        admin_tab = tk.Frame(navbar, bg=TEXT_YELLOW, width=150)
        admin_tab.pack(side=tk.LEFT, padx=5, fill=tk.Y)
        admin_tab_lbl = tk.Label(admin_tab, text="🛡️ Order Admin", font=("Inter", 10, "bold"), bg=TEXT_YELLOW, fg=BG_DARK)
        admin_tab_lbl.pack(expand=True)
        
        logout_btn = tk.Button(navbar, text="Logout", font=("Inter", 10, "bold"), bg=BG_PANEL, fg=TEXT_RED, 
                               bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                               command=self.admin_logout)
        logout_btn.pack(side=tk.RIGHT, padx=20, fill=tk.Y)

        # Sub-navigation for admin panel
        sub_nav = tk.Frame(self.main_container, bg=BG_PANEL, height=45)
        sub_nav.pack(fill=tk.X, side=tk.TOP)
        sub_nav.pack_propagate(False)
        
        # Sub-nav tabs
        self.orders_tab_btn = tk.Button(sub_nav, text="📋 Orders & Analytics", font=("Inter", 9, "bold"),
                                        bg=BG_CARD if self.admin_sub_view == "orders" else BG_PANEL,
                                        fg=ACCENT_TEAL if self.admin_sub_view == "orders" else TEXT_GRAY,
                                        bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                                        command=lambda: self.switch_admin_sub_view("orders"))
        self.orders_tab_btn.pack(side=tk.LEFT, fill=tk.Y, padx=5)
        
        self.menu_tab_btn = tk.Button(sub_nav, text="🍔 Menu Management", font=("Inter", 9, "bold"),
                                      bg=BG_CARD if self.admin_sub_view == "menu" else BG_PANEL,
                                      fg=ACCENT_TEAL if self.admin_sub_view == "menu" else TEXT_GRAY,
                                      bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                                      command=lambda: self.switch_admin_sub_view("menu"))
        self.menu_tab_btn.pack(side=tk.LEFT, fill=tk.Y, padx=5)
        
        self.addons_tab_btn = tk.Button(sub_nav, text="➕ Add-ons & Options", font=("Inter", 9, "bold"),
                                        bg=BG_CARD if self.admin_sub_view == "addons" else BG_PANEL,
                                        fg=ACCENT_TEAL if self.admin_sub_view == "addons" else TEXT_GRAY,
                                        bd=0, activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                                        command=lambda: self.switch_admin_sub_view("addons"))
        self.addons_tab_btn.pack(side=tk.LEFT, fill=tk.Y, padx=5)

        # Main Split Content Frame
        self.admin_content_frame = tk.Frame(self.main_container, bg=BG_DARK)
        self.admin_content_frame.pack(fill=tk.BOTH, expand=True)

        if self.admin_sub_view == "orders":
            self.render_orders_sub_view()
        elif self.admin_sub_view == "menu":
            self.render_menu_editor_sub_view()
        elif self.admin_sub_view == "addons":
            self.render_addons_editor_sub_view()

    def switch_admin_sub_view(self, view_name):
        self.admin_sub_view = view_name
        self.show_admin_dashboard()

    def render_orders_sub_view(self):
        # Left Side (Order Management Dashboard)
        order_mgmt = tk.Frame(self.admin_content_frame, bg=BG_DARK)
        order_mgmt.pack(fill=tk.BOTH, expand=True, side=tk.LEFT, padx=15, pady=10)
        
        # Dashboard Controls (Filters)
        self.admin_filter = "all"
        filter_bar = tk.Frame(order_mgmt, bg=BG_PANEL, height=50)
        filter_bar.pack(fill=tk.X, side=tk.TOP, pady=(0, 10))
        filter_bar.pack_propagate(False)
        
        tk.Label(filter_bar, text="Filter Orders:", font=("Inter", 9, "bold"), bg=BG_PANEL, fg=TEXT_GRAY).pack(side=tk.LEFT, padx=15)
        
        filters = ["all", "pending", "preparing", "ready", "delivered", "cancelled"]
        self.filter_buttons = {}
        for f in filters:
            btn = tk.Button(filter_bar, text=f.capitalize(), font=("Inter", 8, "bold"), 
                            bg=TEXT_YELLOW if f == self.admin_filter else BG_DARK,
                            fg=BG_DARK if f == self.admin_filter else TEXT_GRAY,
                            bd=0, padx=10, command=lambda f_val=f: self.set_admin_filter(f_val))
            btn.pack(side=tk.LEFT, padx=5, pady=12)
            self.filter_buttons[f] = btn
            
        # Orders list
        self.orders_list_frame = tk.Frame(order_mgmt, bg=BG_DARK)
        self.orders_list_frame.pack(fill=tk.BOTH, expand=True)
        self.render_admin_orders()
        
        # Right Side (Stats Panel)
        stats_panel = tk.Frame(self.admin_content_frame, bg=BG_PANEL, width=400)
        stats_panel.pack(fill=tk.Y, side=tk.RIGHT, padx=(10, 0))
        stats_panel.pack_propagate(False)
        
        tk.Label(stats_panel, text="📈 Statistics & Revenue", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        # Stats summary block
        summary = self.order_system.get_order_summary()
        summary_frame = tk.Frame(stats_panel, bg=BG_CARD, padx=10, pady=10)
        summary_frame.pack(fill=tk.X, padx=15, pady=5)
        
        tk.Label(summary_frame, text=f"Total Completed Revenue: ₱{summary['total_revenue']:.2f}", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_GREEN).pack(anchor="w")
        tk.Label(summary_frame, text=f"Total Orders Placed: {summary['total_orders']}", font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE).pack(anchor="w")
        
        # Drawing a nice Custom Pie Chart using TK Canvas
        tk.Label(stats_panel, text="Revenue by Shop:", font=("Inter", 9, "bold"), bg=BG_PANEL, fg=TEXT_GRAY).pack(anchor="w", padx=15, pady=(15, 2))
        
        pie_canvas = tk.Canvas(stats_panel, width=370, height=220, bg=BG_CARD, bd=0, highlightthickness=0)
        pie_canvas.pack(padx=15, pady=5)
        self.draw_shop_revenue_pie(pie_canvas, summary["revenue_by_shop"])
        
        # Popular Items list
        tk.Label(stats_panel, text="Popular Items:", font=("Inter", 9, "bold"), bg=BG_PANEL, fg=TEXT_GRAY).pack(anchor="w", padx=15, pady=(15, 2))
        
        popular_frame = tk.Frame(stats_panel, bg=BG_CARD)
        popular_frame.pack(fill=tk.BOTH, expand=True, padx=15, pady=5)
        
        for idx, item in enumerate(summary["popular_items"][:5]):
            lbl_text = f"{idx+1}. {item['emoji']} {item['name']} ({item['count']} sold)"
            tk.Label(popular_frame, text=lbl_text, font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE).pack(anchor="w", padx=10, pady=3)

    def render_menu_editor_sub_view(self):
        # 3 column layout: Shops, Categories, Items
        # Make sure editor_selected_shop is valid, else default to first shop
        if not self.editor_selected_shop or self.editor_selected_shop not in menu_data.SHOPS:
            if menu_data.SHOPS:
                self.editor_selected_shop = list(menu_data.SHOPS.keys())[0]
            else:
                self.editor_selected_shop = None
                
        # Make sure editor_selected_category is valid for selected shop
        if self.editor_selected_shop:
            categories = menu_data.SHOPS[self.editor_selected_shop]["categories"]
            if not self.editor_selected_category or self.editor_selected_category not in categories:
                if categories:
                    self.editor_selected_category = list(categories.keys())[0]
                else:
                    self.editor_selected_category = None
        else:
            self.editor_selected_category = None

        # Create the three frames
        shops_frame = tk.Frame(self.admin_content_frame, bg=BG_PANEL, width=280)
        shops_frame.pack(side=tk.LEFT, fill=tk.BOTH, padx=(10, 5), pady=10)
        shops_frame.pack_propagate(False)
        
        categories_frame = tk.Frame(self.admin_content_frame, bg=BG_PANEL, width=280)
        categories_frame.pack(side=tk.LEFT, fill=tk.BOTH, padx=5, pady=10)
        categories_frame.pack_propagate(False)
        
        items_frame = tk.Frame(self.admin_content_frame, bg=BG_PANEL)
        items_frame.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=(5, 10), pady=10)
        
        # --- 1. SHOPS COLUMN ---
        shops_header = tk.Frame(shops_frame, bg=BG_CARD, height=40)
        shops_header.pack(fill=tk.X)
        tk.Label(shops_header, text="🏪 Shops", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT, padx=10)
        
        add_shop_btn = tk.Button(shops_header, text="➕ Add", font=("Inter", 8, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, padx=8,
                                 command=self.admin_add_shop)
        add_shop_btn.pack(side=tk.RIGHT, padx=10, pady=8)
        
        # Scrollable shops list
        shops_list = tk.Frame(shops_frame, bg=BG_PANEL)
        shops_list.pack(fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        canvas_shops = tk.Canvas(shops_list, bg=BG_PANEL, bd=0, highlightthickness=0)
        scroll_shops = ttk.Scrollbar(shops_list, orient=tk.VERTICAL, command=canvas_shops.yview)
        frame_shops = tk.Frame(canvas_shops, bg=BG_PANEL)
        
        frame_shops.bind("<Configure>", lambda e: canvas_shops.configure(scrollregion=canvas_shops.bbox("all")))
        canvas_shops.create_window((0, 0), window=frame_shops, anchor="nw")
        canvas_shops.configure(yscrollcommand=scroll_shops.set)
        canvas_shops.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        scroll_shops.pack(side=tk.RIGHT, fill=tk.Y)
        
        for slug, shop in menu_data.SHOPS.items():
            is_sel = (slug == self.editor_selected_shop)
            bg_col = BG_CARD if is_sel else BG_PANEL
            fg_col = ACCENT_TEAL if is_sel else TEXT_WHITE
            
            shop_row = tk.Frame(frame_shops, bg=bg_col, bd=0, pady=4, padx=5)
            shop_row.pack(fill=tk.X, pady=2)
            
            # Shop name button
            btn = tk.Button(shop_row, text=f"{shop['logo_emoji']} {shop['name']}", font=("Inter", 9),
                            bg=bg_col, fg=fg_col, bd=0, anchor="w", activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                            command=lambda s=slug: self.select_editor_shop(s))
            btn.pack(side=tk.LEFT, fill=tk.X, expand=True)
            
            # Edit/Delete buttons
            edit_btn = tk.Button(shop_row, text="✏️", font=("Inter", 8), bg=bg_col, fg=TEXT_YELLOW, bd=0, padx=4,
                                 command=lambda s=slug: self.admin_edit_shop(s))
            edit_btn.pack(side=tk.RIGHT)
            
            del_btn = tk.Button(shop_row, text="🗑️", font=("Inter", 8), bg=bg_col, fg=TEXT_RED, bd=0, padx=4,
                                command=lambda s=slug: self.admin_delete_shop(s))
            del_btn.pack(side=tk.RIGHT)
            
        # --- 2. CATEGORIES COLUMN ---
        cat_header = tk.Frame(categories_frame, bg=BG_CARD, height=40)
        cat_header.pack(fill=tk.X)
        tk.Label(cat_header, text="🗂️ Categories", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT, padx=10)
        

        
        # Scrollable categories list
        cat_list = tk.Frame(categories_frame, bg=BG_PANEL)
        cat_list.pack(fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        canvas_cat = tk.Canvas(cat_list, bg=BG_PANEL, bd=0, highlightthickness=0)
        scroll_cat = ttk.Scrollbar(cat_list, orient=tk.VERTICAL, command=canvas_cat.yview)
        frame_cat = tk.Frame(canvas_cat, bg=BG_PANEL)
        
        frame_cat.bind("<Configure>", lambda e: canvas_cat.configure(scrollregion=canvas_cat.bbox("all")))
        canvas_cat.create_window((0, 0), window=frame_cat, anchor="nw")
        canvas_cat.configure(yscrollcommand=scroll_cat.set)
        canvas_cat.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        scroll_cat.pack(side=tk.RIGHT, fill=tk.Y)
        
        if self.editor_selected_shop:
            shop_cats = menu_data.SHOPS[self.editor_selected_shop]["categories"]
            for cat_name in shop_cats.keys():
                is_sel = (cat_name == self.editor_selected_category)
                bg_col = BG_CARD if is_sel else BG_PANEL
                fg_col = ACCENT_TEAL if is_sel else TEXT_WHITE
                
                cat_row = tk.Frame(frame_cat, bg=bg_col, bd=0, pady=4, padx=5)
                cat_row.pack(fill=tk.X, pady=2)
                
                # Category name button
                btn = tk.Button(cat_row, text=cat_name, font=("Inter", 9),
                                bg=bg_col, fg=fg_col, bd=0, anchor="w", activebackground=BG_CARD, activeforeground=TEXT_WHITE,
                                command=lambda c=cat_name: self.select_editor_category(c))
                btn.pack(side=tk.LEFT, fill=tk.X, expand=True)
                
                # Edit/Delete buttons
                edit_btn = tk.Button(cat_row, text="✏️", font=("Inter", 8), bg=bg_col, fg=TEXT_YELLOW, bd=0, padx=4,
                                     command=lambda c=cat_name: self.admin_edit_category(c))
                edit_btn.pack(side=tk.RIGHT)
                
                del_btn = tk.Button(cat_row, text="🗑️", font=("Inter", 8), bg=bg_col, fg=TEXT_RED, bd=0, padx=4,
                                    command=lambda c=cat_name: self.admin_delete_category(c))
                del_btn.pack(side=tk.RIGHT)
        else:
            tk.Label(frame_cat, text="Select a shop first.", font=("Inter", 9, "italic"), bg=BG_PANEL, fg=TEXT_GRAY).pack(pady=20)
            
        # --- 3. ITEMS COLUMN ---
        items_header = tk.Frame(items_frame, bg=BG_CARD, height=40)
        items_header.pack(fill=tk.X)
        tk.Label(items_header, text="🍹 Menu Items", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT, padx=10)
        
        add_item_btn = tk.Button(items_header, text="➕ Add Item", font=("Inter", 8, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, padx=10,
                                 state="normal" if self.editor_selected_category else "disabled",
                                 command=self.admin_add_item)
        add_item_btn.pack(side=tk.RIGHT, padx=10, pady=8)
        
        # Scrollable items list
        items_list = tk.Frame(items_frame, bg=BG_PANEL)
        items_list.pack(fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        canvas_items = tk.Canvas(items_list, bg=BG_PANEL, bd=0, highlightthickness=0)
        scroll_items = ttk.Scrollbar(items_list, orient=tk.VERTICAL, command=canvas_items.yview)
        frame_items = tk.Frame(canvas_items, bg=BG_PANEL)
        
        frame_items.bind("<Configure>", lambda e: canvas_items.configure(scrollregion=canvas_items.bbox("all")))
        canvas_items.create_window((0, 0), window=frame_items, anchor="nw")
        canvas_items.configure(yscrollcommand=scroll_items.set)
        canvas_items.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        scroll_items.pack(side=tk.RIGHT, fill=tk.Y)
        
        if self.editor_selected_shop and self.editor_selected_category:
            cat_items = menu_data.SHOPS[self.editor_selected_shop]["categories"][self.editor_selected_category]
            
            # Table header
            table_header = tk.Frame(frame_items, bg=BG_CARD, pady=4, padx=5)
            table_header.pack(fill=tk.X, pady=(0, 5))
            tk.Label(table_header, text="Image", font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GRAY, width=6, anchor="w").pack(side=tk.LEFT)
            tk.Label(table_header, text="Name", font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GRAY, width=20, anchor="w").pack(side=tk.LEFT, padx=5)
            tk.Label(table_header, text="Price", font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GRAY, width=8, anchor="w").pack(side=tk.LEFT, padx=5)
            tk.Label(table_header, text="Emoji", font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GRAY, width=6, anchor="w").pack(side=tk.LEFT, padx=5)
            tk.Label(table_header, text="Actions", font=("Inter", 8, "bold"), bg=BG_CARD, fg=TEXT_GRAY, anchor="e").pack(side=tk.RIGHT, padx=10)
            
            for idx, item in enumerate(cat_items):
                item_row = tk.Frame(frame_items, bg=BG_CARD, pady=6, padx=5)
                item_row.pack(fill=tk.X, pady=2)
                
                # Image thumbnail
                thumb = self.get_image(item["image"], size=(30, 30))
                thumb_lbl = tk.Label(item_row, image=thumb, bg=BG_CARD)
                thumb_lbl.image = thumb
                thumb_lbl.pack(side=tk.LEFT, width=45)
                
                # Name
                tk.Label(item_row, text=item["name"], font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE, width=20, anchor="w").pack(side=tk.LEFT, padx=5)
                
                # Price
                tk.Label(item_row, text=f"₱{item['price']}", font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_GREEN, width=8, anchor="w").pack(side=tk.LEFT, padx=5)
                
                # Emoji
                tk.Label(item_row, text=item.get("emoji", ""), font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE, width=6, anchor="w").pack(side=tk.LEFT, padx=5)
                
                # Edit/Delete buttons
                del_btn = tk.Button(item_row, text="Delete", font=("Inter", 8, "bold"), bg=TEXT_RED, fg=TEXT_WHITE, bd=0, padx=8, pady=3,
                                    command=lambda i_idx=idx: self.admin_delete_item(i_idx))
                del_btn.pack(side=tk.RIGHT, padx=5)
                
                edit_btn = tk.Button(item_row, text="Edit", font=("Inter", 8, "bold"), bg=TEXT_YELLOW, fg=BG_DARK, bd=0, padx=8, pady=3,
                                     command=lambda i_idx=idx: self.admin_edit_item(i_idx))
                edit_btn.pack(side=tk.RIGHT, padx=5)
        else:
            tk.Label(frame_items, text="Select a shop and category first.", font=("Inter", 9, "italic"), bg=BG_PANEL, fg=TEXT_GRAY).pack(pady=20)

    def select_editor_shop(self, slug):
        self.editor_selected_shop = slug
        # Reset selected category to the first category of this shop
        categories = menu_data.SHOPS[slug]["categories"]
        if categories:
            self.editor_selected_category = list(categories.keys())[0]
        else:
            self.editor_selected_category = None
        self.show_admin_dashboard()

    def select_editor_category(self, cat_name):
        self.editor_selected_category = cat_name
        self.show_admin_dashboard()

    def admin_add_shop(self):
        self.show_shop_form_popup(None)

    def admin_edit_shop(self, slug):
        self.show_shop_form_popup(slug)

    def show_shop_form_popup(self, slug=None):
        popup = tk.Toplevel(self)
        popup.title("Add New Shop" if slug is None else "Edit Shop")
        popup.geometry("450x420")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        popup.grab_set()
        
        is_edit = slug is not None
        shop_data = menu_data.SHOPS.get(slug, {}) if is_edit else {}
        
        # Fields
        tk.Label(popup, text="Shop Editor", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        # Slug/ID
        slug_frame = tk.Frame(popup, bg=BG_PANEL)
        slug_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(slug_frame, text="Shop Slug/ID (lowercase, e.g. 'starbucks'):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        slug_ent = tk.Entry(slug_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        slug_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            slug_ent.insert(0, slug)
            slug_ent.config(state="disabled")
            
        # Name
        name_frame = tk.Frame(popup, bg=BG_PANEL)
        name_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(name_frame, text="Shop Name:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        name_ent = tk.Entry(name_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        name_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            name_ent.insert(0, shop_data.get("name", ""))
            
        # Brand Color
        color_frame = tk.Frame(popup, bg=BG_PANEL)
        color_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(color_frame, text="Brand Color (Hex, e.g. #FF6B35):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        color_ent = tk.Entry(color_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        color_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            color_ent.insert(0, shop_data.get("brand_color", ""))
            
        # Logo Emoji
        emoji_frame = tk.Frame(popup, bg=BG_PANEL)
        emoji_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(emoji_frame, text="Logo Emoji (e.g. ☕ or 🧋):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        emoji_ent = tk.Entry(emoji_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        emoji_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            emoji_ent.insert(0, shop_data.get("logo_emoji", ""))
            
        # Logo Image Path
        img_frame = tk.Frame(popup, bg=BG_PANEL)
        img_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(img_frame, text="Logo Image Path:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        
        path_select_frame = tk.Frame(img_frame, bg=BG_PANEL)
        path_select_frame.pack(fill=tk.X, pady=2)
        
        img_ent = tk.Entry(path_select_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        img_ent.pack(side=tk.LEFT, fill=tk.X, expand=True, ipady=4)
        if is_edit:
            img_ent.insert(0, shop_data.get("logo_image", ""))
            
        def browse_img():
            filename = filedialog.askopenfilename(
                title="Select Logo Image",
                filetypes=[("Image Files", "*.png;*.jpg;*.jpeg;*.gif")]
            )
            if filename:
                # Copy or make path relative if it's in the project
                proj_dir = os.path.dirname(os.path.abspath(__file__))
                try:
                    rel_path = os.path.relpath(filename, proj_dir)
                    if not rel_path.startswith(".."):
                        filename = rel_path
                except:
                    pass
                img_ent.delete(0, tk.END)
                img_ent.insert(0, filename)
                
        browse_btn = tk.Button(path_select_frame, text="Browse...", font=("Inter", 8, "bold"), bg=BG_DARK, fg=TEXT_WHITE, bd=0, padx=10,
                               command=browse_img)
        browse_btn.pack(side=tk.RIGHT, padx=(5, 0))
        
        # Save Button
        def save_shop():
            s_slug = slug_ent.get().strip().lower()
            s_name = name_ent.get().strip()
            s_color = color_ent.get().strip()
            s_emoji = emoji_ent.get().strip()
            s_img = img_ent.get().strip()
            
            if not s_slug or not s_name:
                messagebox.showerror("Validation Error", "Slug and Name are required.")
                return
                
            if not is_edit and s_slug in menu_data.SHOPS:
                messagebox.showerror("Validation Error", f"Shop Slug '{s_slug}' already exists.")
                return
                
            if is_edit:
                menu_data.SHOPS[slug]["name"] = s_name
                menu_data.SHOPS[slug]["brand_color"] = s_color
                menu_data.SHOPS[slug]["logo_emoji"] = s_emoji
                menu_data.SHOPS[slug]["logo_image"] = s_img
            else:
                menu_data.SHOPS[s_slug] = {
                    "name": s_name,
                    "brand_color": s_color,
                    "logo_emoji": s_emoji,
                    "logo_image": s_img,
                    "categories": {}
                }
                self.editor_selected_shop = s_slug
                self.editor_selected_category = None
                
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Shop saved successfully.")
                popup.destroy()
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")
                
        btn_frame = tk.Frame(popup, bg=BG_PANEL)
        btn_frame.pack(fill=tk.X, side=tk.BOTTOM, padx=20, pady=15)
        
        cancel_btn = tk.Button(btn_frame, text="Cancel", font=("Inter", 9, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0, width=12, pady=8,
                               command=popup.destroy)
        cancel_btn.pack(side=tk.LEFT)
        
        save_btn = tk.Button(btn_frame, text="Save Shop", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=15, pady=8,
                             command=save_shop)
        save_btn.pack(side=tk.RIGHT)

    def admin_delete_shop(self, slug):
        if messagebox.askyesno("Confirm Delete", f"Are you sure you want to delete shop '{menu_data.SHOPS[slug]['name']}'?\nAll its categories and items will be deleted."):
            del menu_data.SHOPS[slug]
            if self.editor_selected_shop == slug:
                self.editor_selected_shop = None
                self.editor_selected_category = None
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Shop deleted successfully.")
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")

    def admin_add_category(self):
        self.show_category_form_popup(None)

    def admin_edit_category(self, cat_name):
        self.show_category_form_popup(cat_name)

    def show_category_form_popup(self, cat_name=None):
        if not self.editor_selected_shop:
            return
            
        popup = tk.Toplevel(self)
        popup.title("Add Category" if cat_name is None else "Edit Category")
        popup.geometry("400x200")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        popup.grab_set()
        
        is_edit = cat_name is not None
        
        tk.Label(popup, text="Category Editor", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        name_frame = tk.Frame(popup, bg=BG_PANEL)
        name_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(name_frame, text="Category Name:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        name_ent = tk.Entry(name_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        name_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            name_ent.insert(0, cat_name)
            
        def save_category():
            c_name = name_ent.get().strip()
            if not c_name:
                messagebox.showerror("Validation Error", "Category Name is required.")
                return
                
            categories = menu_data.SHOPS[self.editor_selected_shop]["categories"]
            
            if is_edit:
                if c_name != cat_name:
                    # Rename key while keeping values
                    categories[c_name] = categories.pop(cat_name)
                    if self.editor_selected_category == cat_name:
                        self.editor_selected_category = c_name
            else:
                if c_name in categories:
                    messagebox.showerror("Validation Error", f"Category '{c_name}' already exists.")
                    return
                categories[c_name] = []
                self.editor_selected_category = c_name
                
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Category saved successfully.")
                popup.destroy()
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")
                
        btn_frame = tk.Frame(popup, bg=BG_PANEL)
        btn_frame.pack(fill=tk.X, side=tk.BOTTOM, padx=20, pady=15)
        
        cancel_btn = tk.Button(btn_frame, text="Cancel", font=("Inter", 9, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0, width=10, pady=6,
                               command=popup.destroy)
        cancel_btn.pack(side=tk.LEFT)
        
        save_btn = tk.Button(btn_frame, text="Save", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=12, pady=6,
                             command=save_category)
        save_btn.pack(side=tk.RIGHT)

    def admin_delete_category(self, cat_name):
        if not self.editor_selected_shop:
            return
        if messagebox.askyesno("Confirm Delete", f"Are you sure you want to delete category '{cat_name}'?\nAll its menu items will be deleted."):
            categories = menu_data.SHOPS[self.editor_selected_shop]["categories"]
            if cat_name in categories:
                del categories[cat_name]
            if self.editor_selected_category == cat_name:
                if categories:
                    self.editor_selected_category = list(categories.keys())[0]
                else:
                    self.editor_selected_category = None
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Category deleted successfully.")
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")

    def admin_add_item(self):
        self.show_item_form_popup(None)

    def admin_edit_item(self, item_index):
        self.show_item_form_popup(item_index)

    def show_item_form_popup(self, item_index=None):
        if not self.editor_selected_shop or not self.editor_selected_category:
            return
            
        popup = tk.Toplevel(self)
        popup.title("Add Menu Item" if item_index is None else "Edit Menu Item")
        popup.geometry("450x380")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        popup.grab_set()
        
        is_edit = item_index is not None
        cat_items = menu_data.SHOPS[self.editor_selected_shop]["categories"][self.editor_selected_category]
        item_data = cat_items[item_index] if is_edit else {}
        
        tk.Label(popup, text="Menu Item Editor", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        # Name
        name_frame = tk.Frame(popup, bg=BG_PANEL)
        name_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(name_frame, text="Item Name:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        name_ent = tk.Entry(name_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        name_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            name_ent.insert(0, item_data.get("name", ""))
            
        # Price
        price_frame = tk.Frame(popup, bg=BG_PANEL)
        price_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(price_frame, text="Price (₱):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        price_ent = tk.Entry(price_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        price_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            price_ent.insert(0, str(item_data.get("price", 0)))
            
        # Emoji
        emoji_frame = tk.Frame(popup, bg=BG_PANEL)
        emoji_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(emoji_frame, text="Emoji (e.g. 🍵 or 🧋):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        emoji_ent = tk.Entry(emoji_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        emoji_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            emoji_ent.insert(0, item_data.get("emoji", "🧋"))
            
        # Image Path
        img_frame = tk.Frame(popup, bg=BG_PANEL)
        img_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(img_frame, text="Image Path:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        
        path_select_frame = tk.Frame(img_frame, bg=BG_PANEL)
        path_select_frame.pack(fill=tk.X, pady=2)
        
        img_ent = tk.Entry(path_select_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        img_ent.pack(side=tk.LEFT, fill=tk.X, expand=True, ipady=4)
        if is_edit:
            img_ent.insert(0, item_data.get("image", ""))
            
        def browse_img():
            filename = filedialog.askopenfilename(
                title="Select Menu Item Image",
                filetypes=[("Image Files", "*.png;*.jpg;*.jpeg;*.gif")]
            )
            if filename:
                proj_dir = os.path.dirname(os.path.abspath(__file__))
                try:
                    rel_path = os.path.relpath(filename, proj_dir)
                    if not rel_path.startswith(".."):
                        filename = rel_path
                except:
                    pass
                img_ent.delete(0, tk.END)
                img_ent.insert(0, filename)
                
        browse_btn = tk.Button(path_select_frame, text="Browse...", font=("Inter", 8, "bold"), bg=BG_DARK, fg=TEXT_WHITE, bd=0, padx=10,
                               command=browse_img)
        browse_btn.pack(side=tk.RIGHT, padx=(5, 0))
        
        def save_item():
            i_name = name_ent.get().strip()
            i_price_str = price_ent.get().strip()
            i_emoji = emoji_ent.get().strip()
            i_img = img_ent.get().strip()
            
            if not i_name or not i_price_str:
                messagebox.showerror("Validation Error", "Name and Price are required.")
                return
                
            try:
                i_price = float(i_price_str)
            except ValueError:
                messagebox.showerror("Validation Error", "Price must be a number.")
                return
                
            new_item = {
                "name": i_name,
                "price": i_price,
                "image": i_img if i_img else "assets/menu_images/default.png",
                "emoji": i_emoji if i_emoji else "🧋"
            }
            
            if is_edit:
                cat_items[item_index] = new_item
            else:
                cat_items.append(new_item)
                
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Menu item saved successfully.")
                popup.destroy()
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")
                
        btn_frame = tk.Frame(popup, bg=BG_PANEL)
        btn_frame.pack(fill=tk.X, side=tk.BOTTOM, padx=20, pady=15)
        
        cancel_btn = tk.Button(btn_frame, text="Cancel", font=("Inter", 9, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0, width=12, pady=8,
                               command=popup.destroy)
        cancel_btn.pack(side=tk.LEFT)
        
        save_btn = tk.Button(btn_frame, text="Save Item", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=15, pady=8,
                             command=save_item)
        save_btn.pack(side=tk.RIGHT)

    def admin_delete_item(self, item_index):
        if not self.editor_selected_shop or not self.editor_selected_category:
            return
        cat_items = menu_data.SHOPS[self.editor_selected_shop]["categories"][self.editor_selected_category]
        item_name = cat_items[item_index]["name"]
        if messagebox.askyesno("Confirm Delete", f"Are you sure you want to delete menu item '{item_name}'?"):
            cat_items.pop(item_index)
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Menu item deleted successfully.")
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")

    def render_addons_editor_sub_view(self):
        # 3 column layout
        addons_frame = tk.Frame(self.admin_content_frame, bg=BG_PANEL, width=380)
        addons_frame.pack(side=tk.LEFT, fill=tk.BOTH, padx=(10, 5), pady=10)
        addons_frame.pack_propagate(False)
        
        sizes_frame = tk.Frame(self.admin_content_frame, bg=BG_PANEL, width=380)
        sizes_frame.pack(side=tk.LEFT, fill=tk.BOTH, padx=5, pady=10)
        sizes_frame.pack_propagate(False)
        
        levels_frame = tk.Frame(self.admin_content_frame, bg=BG_PANEL)
        levels_frame.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=(5, 10), pady=10)
        
        # --- 1. ADD-ONS / TOPPINGS COLUMN ---
        addons_header = tk.Frame(addons_frame, bg=BG_CARD, height=40)
        addons_header.pack(fill=tk.X)
        tk.Label(addons_header, text="➕ Add-ons / Toppings", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT, padx=10)
        
        add_addon_btn = tk.Button(addons_header, text="➕ Add", font=("Inter", 8, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, padx=8,
                                  command=self.admin_add_addon)
        add_addon_btn.pack(side=tk.RIGHT, padx=10, pady=8)
        
        addons_list = tk.Frame(addons_frame, bg=BG_PANEL)
        addons_list.pack(fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        canvas_addons = tk.Canvas(addons_list, bg=BG_PANEL, bd=0, highlightthickness=0)
        scroll_addons = ttk.Scrollbar(addons_list, orient=tk.VERTICAL, command=canvas_addons.yview)
        frame_addons = tk.Frame(canvas_addons, bg=BG_PANEL)
        
        frame_addons.bind("<Configure>", lambda e: canvas_addons.configure(scrollregion=canvas_addons.bbox("all")))
        canvas_addons.create_window((0, 0), window=frame_addons, anchor="nw")
        canvas_addons.configure(yscrollcommand=scroll_addons.set)
        canvas_addons.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        scroll_addons.pack(side=tk.RIGHT, fill=tk.Y)
        
        for name, price in menu_data.ADDONS.items():
            row = tk.Frame(frame_addons, bg=BG_CARD, bd=0, pady=4, padx=5)
            row.pack(fill=tk.X, pady=2)
            
            tk.Label(row, text=name, font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE, width=20, anchor="w").pack(side=tk.LEFT)
            tk.Label(row, text=f"+₱{price}", font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_GREEN, width=8, anchor="w").pack(side=tk.LEFT, padx=5)
            
            del_btn = tk.Button(row, text="🗑️", font=("Inter", 8), bg=BG_CARD, fg=TEXT_RED, bd=0, padx=4,
                                command=lambda n=name: self.admin_delete_addon(n))
            del_btn.pack(side=tk.RIGHT)
            
            edit_btn = tk.Button(row, text="✏️", font=("Inter", 8), bg=BG_CARD, fg=TEXT_YELLOW, bd=0, padx=4,
                                 command=lambda n=name: self.admin_edit_addon(n))
            edit_btn.pack(side=tk.RIGHT)
            
        # --- 2. SIZES COLUMN ---
        sizes_header = tk.Frame(sizes_frame, bg=BG_CARD, height=40)
        sizes_header.pack(fill=tk.X)
        tk.Label(sizes_header, text="📐 Sizes & Pricing", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT, padx=10)
        
        add_size_btn = tk.Button(sizes_header, text="➕ Add", font=("Inter", 8, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, padx=8,
                                 command=self.admin_add_size)
        add_size_btn.pack(side=tk.RIGHT, padx=10, pady=8)
        
        sizes_list = tk.Frame(sizes_frame, bg=BG_PANEL)
        sizes_list.pack(fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        canvas_sizes = tk.Canvas(sizes_list, bg=BG_PANEL, bd=0, highlightthickness=0)
        scroll_sizes = ttk.Scrollbar(sizes_list, orient=tk.VERTICAL, command=canvas_sizes.yview)
        frame_sizes = tk.Frame(canvas_sizes, bg=BG_PANEL)
        
        frame_sizes.bind("<Configure>", lambda e: canvas_sizes.configure(scrollregion=canvas_sizes.bbox("all")))
        canvas_sizes.create_window((0, 0), window=frame_sizes, anchor="nw")
        canvas_sizes.configure(yscrollcommand=scroll_sizes.set)
        canvas_sizes.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        scroll_sizes.pack(side=tk.RIGHT, fill=tk.Y)
        
        for name, price in menu_data.SIZES.items():
            row = tk.Frame(frame_sizes, bg=BG_CARD, bd=0, pady=4, padx=5)
            row.pack(fill=tk.X, pady=2)
            
            tk.Label(row, text=name, font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE, width=20, anchor="w").pack(side=tk.LEFT)
            tk.Label(row, text=f"+₱{price}", font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_GREEN, width=8, anchor="w").pack(side=tk.LEFT, padx=5)
            
            del_btn = tk.Button(row, text="🗑️", font=("Inter", 8), bg=BG_CARD, fg=TEXT_RED, bd=0, padx=4,
                                command=lambda n=name: self.admin_delete_size(n))
            del_btn.pack(side=tk.RIGHT)
            
            edit_btn = tk.Button(row, text="✏️", font=("Inter", 8), bg=BG_CARD, fg=TEXT_YELLOW, bd=0, padx=4,
                                 command=lambda n=name: self.admin_edit_size(n))
            edit_btn.pack(side=tk.RIGHT)
            
        # --- 3. CUSTOMIZATION LEVELS COLUMN (Sugar & Ice) ---
        levels_header = tk.Frame(levels_frame, bg=BG_CARD, height=40)
        levels_header.pack(fill=tk.X)
        tk.Label(levels_header, text="⚙️ Sugar & Ice Options", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT, padx=10)
        
        # Sub-divide levels frame into two equal parts: Sugar on left, Ice on right
        sugar_column = tk.Frame(levels_frame, bg=BG_PANEL)
        sugar_column.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        ice_column = tk.Frame(levels_frame, bg=BG_PANEL)
        ice_column.pack(side=tk.LEFT, fill=tk.BOTH, expand=True, padx=5, pady=5)
        
        # Sugar Section
        tk.Label(sugar_column, text="Sugar Levels:", font=("Inter", 9, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(anchor="w", pady=5)
        sugar_add_frame = tk.Frame(sugar_column, bg=BG_PANEL)
        sugar_add_frame.pack(fill=tk.X, pady=2)
        
        sugar_ent = tk.Entry(sugar_add_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        sugar_ent.pack(side=tk.LEFT, fill=tk.X, expand=True, ipady=4)
        
        def add_sugar():
            val = sugar_ent.get().strip()
            if not val:
                return
            if val in menu_data.SUGAR_LEVELS:
                messagebox.showerror("Validation Error", "Level already exists.")
                return
            menu_data.SUGAR_LEVELS.append(val)
            if menu_data.save_menu_data():
                sugar_ent.delete(0, tk.END)
                self.show_admin_dashboard()
                
        sugar_add_btn = tk.Button(sugar_add_frame, text="➕ Add", font=("Inter", 8, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, padx=8,
                                  command=add_sugar)
        sugar_add_btn.pack(side=tk.RIGHT, padx=(5, 0))
        
        sugar_list_frame = tk.Frame(sugar_column, bg=BG_PANEL)
        sugar_list_frame.pack(fill=tk.BOTH, expand=True, pady=5)
        for val in menu_data.SUGAR_LEVELS:
            row = tk.Frame(sugar_list_frame, bg=BG_CARD, bd=0, pady=4, padx=5)
            row.pack(fill=tk.X, pady=2)
            tk.Label(row, text=val, font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT)
            del_btn = tk.Button(row, text="🗑️", font=("Inter", 8), bg=BG_CARD, fg=TEXT_RED, bd=0, padx=4,
                                command=lambda v=val: self.admin_delete_sugar(v))
            del_btn.pack(side=tk.RIGHT)
            
        # Ice Section
        tk.Label(ice_column, text="Ice Levels:", font=("Inter", 9, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(anchor="w", pady=5)
        ice_add_frame = tk.Frame(ice_column, bg=BG_PANEL)
        ice_add_frame.pack(fill=tk.X, pady=2)
        
        ice_ent = tk.Entry(ice_add_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        ice_ent.pack(side=tk.LEFT, fill=tk.X, expand=True, ipady=4)
        
        def add_ice():
            val = ice_ent.get().strip()
            if not val:
                return
            if val in menu_data.ICE_LEVELS:
                messagebox.showerror("Validation Error", "Level already exists.")
                return
            menu_data.ICE_LEVELS.append(val)
            if menu_data.save_menu_data():
                ice_ent.delete(0, tk.END)
                self.show_admin_dashboard()
                
        ice_add_btn = tk.Button(ice_add_frame, text="➕ Add", font=("Inter", 8, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, padx=8,
                                command=add_ice)
        ice_add_btn.pack(side=tk.RIGHT, padx=(5, 0))
        
        ice_list_frame = tk.Frame(ice_column, bg=BG_PANEL)
        ice_list_frame.pack(fill=tk.BOTH, expand=True, pady=5)
        for val in menu_data.ICE_LEVELS:
            row = tk.Frame(ice_list_frame, bg=BG_CARD, bd=0, pady=4, padx=5)
            row.pack(fill=tk.X, pady=2)
            tk.Label(row, text=val, font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE).pack(side=tk.LEFT)
            del_btn = tk.Button(row, text="🗑️", font=("Inter", 8), bg=BG_CARD, fg=TEXT_RED, bd=0, padx=4,
                                command=lambda v=val: self.admin_delete_ice(v))
            del_btn.pack(side=tk.RIGHT)

    def admin_add_addon(self):
        self.show_addon_form_popup(None)

    def admin_edit_addon(self, name):
        self.show_addon_form_popup(name)

    def show_addon_form_popup(self, name=None):
        popup = tk.Toplevel(self)
        popup.title("Add Add-on" if name is None else "Edit Add-on")
        popup.geometry("400x220")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        popup.grab_set()
        
        is_edit = name is not None
        
        tk.Label(popup, text="Add-on Editor", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        # Name
        name_frame = tk.Frame(popup, bg=BG_PANEL)
        name_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(name_frame, text="Add-on Name:", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        name_ent = tk.Entry(name_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        name_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            name_ent.insert(0, name)
            
        # Price
        price_frame = tk.Frame(popup, bg=BG_PANEL)
        price_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(price_frame, text="Price (₱):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        price_ent = tk.Entry(price_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        price_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            price_ent.insert(0, str(menu_data.ADDONS[name]))
            
        def save_addon():
            a_name = name_ent.get().strip()
            a_price_str = price_ent.get().strip()
            if not a_name or not a_price_str:
                messagebox.showerror("Validation Error", "Name and Price are required.")
                return
            try:
                a_price = float(a_price_str)
            except ValueError:
                messagebox.showerror("Validation Error", "Price must be a number.")
                return
                
            if is_edit:
                if a_name != name:
                    del menu_data.ADDONS[name]
                menu_data.ADDONS[a_name] = a_price
            else:
                if a_name in menu_data.ADDONS:
                    messagebox.showerror("Validation Error", f"Add-on '{a_name}' already exists.")
                    return
                menu_data.ADDONS[a_name] = a_price
                
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Add-on saved successfully.")
                popup.destroy()
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")
                
        btn_frame = tk.Frame(popup, bg=BG_PANEL)
        btn_frame.pack(fill=tk.X, side=tk.BOTTOM, padx=20, pady=15)
        
        cancel_btn = tk.Button(btn_frame, text="Cancel", font=("Inter", 9, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0, width=10, pady=6,
                               command=popup.destroy)
        cancel_btn.pack(side=tk.LEFT)
        
        save_btn = tk.Button(btn_frame, text="Save", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=12, pady=6,
                             command=save_addon)
        save_btn.pack(side=tk.RIGHT)

    def admin_delete_addon(self, name):
        if messagebox.askyesno("Confirm Delete", f"Are you sure you want to delete add-on '{name}'?"):
            if name in menu_data.ADDONS:
                del menu_data.ADDONS[name]
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Add-on deleted successfully.")
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")

    def admin_add_size(self):
        self.show_size_form_popup(None)

    def admin_edit_size(self, name):
        self.show_size_form_popup(name)

    def show_size_form_popup(self, name=None):
        popup = tk.Toplevel(self)
        popup.title("Add Size" if name is None else "Edit Size")
        popup.geometry("400x220")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        popup.grab_set()
        
        is_edit = name is not None
        
        tk.Label(popup, text="Size Editor", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=15)
        
        # Name
        name_frame = tk.Frame(popup, bg=BG_PANEL)
        name_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(name_frame, text="Size Name (e.g. 'Large'):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        name_ent = tk.Entry(name_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        name_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            name_ent.insert(0, name)
            
        # Price
        price_frame = tk.Frame(popup, bg=BG_PANEL)
        price_frame.pack(fill=tk.X, padx=20, pady=5)
        tk.Label(price_frame, text="Extra Price (₱):", font=("Inter", 9), bg=BG_PANEL, fg=TEXT_WHITE).pack(anchor="w")
        price_ent = tk.Entry(price_frame, bg=BG_DARK, fg=TEXT_WHITE, insertbackground=TEXT_WHITE, bd=0, font=("Inter", 10))
        price_ent.pack(fill=tk.X, ipady=4, pady=2)
        if is_edit:
            price_ent.insert(0, str(menu_data.SIZES[name]))
            
        def save_size():
            s_name = name_ent.get().strip()
            s_price_str = price_ent.get().strip()
            if not s_name or not s_price_str:
                messagebox.showerror("Validation Error", "Name and Price are required.")
                return
            try:
                s_price = float(s_price_str)
            except ValueError:
                messagebox.showerror("Validation Error", "Price must be a number.")
                return
                
            if is_edit:
                if s_name != name:
                    del menu_data.SIZES[name]
                menu_data.SIZES[s_name] = s_price
            else:
                if s_name in menu_data.SIZES:
                    messagebox.showerror("Validation Error", f"Size '{s_name}' already exists.")
                    return
                menu_data.SIZES[s_name] = s_price
                
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Size saved successfully.")
                popup.destroy()
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")
                
        btn_frame = tk.Frame(popup, bg=BG_PANEL)
        btn_frame.pack(fill=tk.X, side=tk.BOTTOM, padx=20, pady=15)
        
        cancel_btn = tk.Button(btn_frame, text="Cancel", font=("Inter", 9, "bold"), bg=BG_DARK, fg=TEXT_RED, bd=0, width=10, pady=6,
                               command=popup.destroy)
        cancel_btn.pack(side=tk.LEFT)
        
        save_btn = tk.Button(btn_frame, text="Save", font=("Inter", 9, "bold"), bg=ACCENT_TEAL, fg=BG_DARK, bd=0, width=12, pady=6,
                             command=save_size)
        save_btn.pack(side=tk.RIGHT)

    def admin_delete_size(self, name):
        if messagebox.askyesno("Confirm Delete", f"Are you sure you want to delete size '{name}'?"):
            if name in menu_data.SIZES:
                del menu_data.SIZES[name]
            if menu_data.save_menu_data():
                messagebox.showinfo("Success", "Size deleted successfully.")
                self.show_admin_dashboard()
            else:
                messagebox.showerror("Error", "Failed to save menu data to file.")

    def admin_delete_sugar(self, val):
        if len(menu_data.SUGAR_LEVELS) <= 1:
            messagebox.showerror("Error", "Must keep at least one sugar level option.")
            return
        if val in menu_data.SUGAR_LEVELS:
            menu_data.SUGAR_LEVELS.remove(val)
        if menu_data.save_menu_data():
            self.show_admin_dashboard()

    def admin_delete_ice(self, val):
        if len(menu_data.ICE_LEVELS) <= 1:
            messagebox.showerror("Error", "Must keep at least one ice level option.")
            return
        if val in menu_data.ICE_LEVELS:
            menu_data.ICE_LEVELS.remove(val)
        if menu_data.save_menu_data():
            self.show_admin_dashboard()

    def admin_logout(self):
        self.is_admin_authenticated = False
        self.show_customer_view()

    def set_admin_filter(self, filter_val):
        self.admin_filter = filter_val
        for f, btn in self.filter_buttons.items():
            if f == filter_val:
                btn.config(bg=TEXT_YELLOW, fg=BG_DARK)
            else:
                btn.config(bg=BG_DARK, fg=TEXT_GRAY)
        self.render_admin_orders()

    def render_admin_orders(self):
        for w in self.orders_list_frame.winfo_children():
            w.destroy()
            
        canvas = tk.Canvas(self.orders_list_frame, bg=BG_DARK, bd=0, highlightthickness=0)
        v_scrollbar = ttk.Scrollbar(self.orders_list_frame, orient=tk.VERTICAL, command=canvas.yview)
        scroll_frame = tk.Frame(canvas, bg=BG_DARK)
        
        scroll_frame.bind(
            "<Configure>",
            lambda e: canvas.configure(scrollregion=canvas.bbox("all"))
        )
        canvas.create_window((0, 0), window=scroll_frame, anchor="nw")
        canvas.configure(yscrollcommand=v_scrollbar.set)
        
        canvas.pack(side=tk.LEFT, fill=tk.BOTH, expand=True)
        v_scrollbar.pack(side=tk.RIGHT, fill=tk.Y)
        
        # Load filtered orders
        all_orders = self.order_system.get_all_orders()
        if self.admin_filter != "all":
            filtered = [o for o in all_orders if o.status == self.admin_filter]
        else:
            filtered = all_orders
            
        # Reverse to show newest first
        filtered = list(reversed(filtered))
        
        if not filtered:
            tk.Label(scroll_frame, text="No orders found.", font=("Inter", 10, "italic"), bg=BG_DARK, fg=TEXT_GRAY).pack(pady=40, padx=20)
            return
            
        for order in filtered:
            self.create_admin_order_card(scroll_frame, order)

    def create_admin_order_card(self, parent, order):
        card = tk.Frame(parent, bg=BG_CARD, bd=1, relief=tk.FLAT, padx=12, pady=12)
        card.pack(fill=tk.X, pady=8)
        
        # Header info
        header_frame = tk.Frame(card, bg=BG_CARD)
        header_frame.pack(fill=tk.X)
        
        id_lbl = tk.Label(header_frame, text=f"Order #{order.order_id}", font=("Inter", 11, "bold"), bg=BG_CARD, fg=ACCENT_TEAL)
        id_lbl.pack(side=tk.LEFT)
        
        # Status badge
        status_color = STATUS_COLORS.get(order.status, TEXT_WHITE)
        status_badge = tk.Frame(header_frame, bg=status_color, bd=0, padx=8, pady=3)
        status_badge.pack(side=tk.LEFT, padx=15)
        status_lbl = tk.Label(status_badge, text=order.status.upper(), font=("Inter", 8, "bold"), bg=status_color, fg=BG_DARK)
        status_lbl.pack()
        
        # Time elapsed
        elapsed_secs = time.time() - order.timestamp
        elapsed_mins = int(elapsed_secs // 60)
        time_text = f"{elapsed_mins}m ago" if elapsed_mins > 0 else "Just now"
        time_lbl = tk.Label(header_frame, text=time_text, font=("Inter", 9), bg=BG_CARD, fg=TEXT_GRAY)
        time_lbl.pack(side=tk.RIGHT)
        
        # Details info
        details_frame = tk.Frame(card, bg=BG_CARD, pady=8)
        details_frame.pack(fill=tk.X)
        
        cust_lbl = tk.Label(details_frame, text=f"Customer: {order.customer_name}", font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_WHITE)
        cust_lbl.pack(anchor="w")
        
        if order.notes:
            notes_lbl = tk.Label(details_frame, text=f"Notes: {order.notes}", font=("Inter", 8, "italic"), bg=BG_CARD, fg=TEXT_YELLOW)
            notes_lbl.pack(anchor="w")
            
        # Display ordered item thumbnails
        items_box = tk.Frame(details_frame, bg=BG_CARD, pady=5)
        items_box.pack(fill=tk.X)
        
        for item in order.items:
            # Inline row for each item
            item_row = tk.Frame(items_box, bg=BG_CARD)
            item_row.pack(fill=tk.X, pady=2)
            
            thumb_photo = self.get_image(item["image_path"], size=(30, 30))
            t_lbl = tk.Label(item_row, image=thumb_photo, bg=BG_CARD)
            t_lbl.image = thumb_photo
            t_lbl.pack(side=tk.LEFT, padx=(0, 5))
            
            desc = f"{item['quantity']}x {item['menu_item']} ({item['size']}) | Sugar: {item['sugar']} | Ice: {item['ice']}"
            if item["addons"]:
                desc += f" [+ {', '.join(item['addons'])}]"
            desc_lbl = tk.Label(item_row, text=desc, font=("Inter", 8), bg=BG_CARD, fg=TEXT_WHITE)
            desc_lbl.pack(side=tk.LEFT)
            
        # Total block
        total_lbl = tk.Label(details_frame, text=f"Total Amount: ₱{order.total:.2f}", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_GREEN)
        total_lbl.pack(anchor="e")
        
        # Action Buttons (Preparing, Ready, Delivered, Cancel)
        actions = tk.Frame(card, bg=BG_CARD, pady=5)
        actions.pack(fill=tk.X)
        
        if order.status == "pending":
            prep_btn = tk.Button(actions, text="Start Preparing", font=("Inter", 8, "bold"), bg="#3498db", fg=TEXT_WHITE, bd=0, padx=10, pady=5,
                                 command=lambda: self.update_order(order.order_id, "preparing"))
            prep_btn.pack(side=tk.LEFT, padx=5)
            
            cancel_btn = tk.Button(actions, text="Cancel Order", font=("Inter", 8, "bold"), bg=TEXT_RED, fg=TEXT_WHITE, bd=0, padx=10, pady=5,
                                   command=lambda: self.update_order(order.order_id, "cancelled"))
            cancel_btn.pack(side=tk.LEFT, padx=5)
            
        elif order.status == "preparing":
            ready_btn = tk.Button(actions, text="Mark Ready", font=("Inter", 8, "bold"), bg="#2ecc71", fg=BG_DARK, bd=0, padx=10, pady=5,
                                  command=lambda: self.update_order(order.order_id, "ready"))
            ready_btn.pack(side=tk.LEFT, padx=5)
            
        elif order.status == "ready":
            deliv_btn = tk.Button(actions, text="Complete / Deliver", font=("Inter", 8, "bold"), bg=TEXT_GRAY, fg=TEXT_WHITE, bd=0, padx=10, pady=5,
                                  command=lambda: self.update_order(order.order_id, "delivered"))
            deliv_btn.pack(side=tk.LEFT, padx=5)
            
        # Click on card to see details
        card.bind("<Double-Button-1>", lambda event, o=order: self.show_order_detail_popup(o))

    def show_order_detail_popup(self, order):
        popup = tk.Toplevel(self)
        popup.title(f"Detailed View - Order #{order.order_id}")
        popup.geometry("600x500")
        popup.configure(bg=BG_PANEL)
        popup.transient(self)
        
        tk.Label(popup, text=f"Order #{order.order_id} details", font=("Inter", 12, "bold"), bg=BG_PANEL, fg=ACCENT_TEAL).pack(pady=10)
        
        info_frame = tk.Frame(popup, bg=BG_CARD, padx=15, pady=15)
        info_frame.pack(fill=tk.BOTH, expand=True, padx=20, pady=10)
        
        tk.Label(info_frame, text=f"Customer: {order.customer_name}", font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(anchor="w", pady=2)
        tk.Label(info_frame, text=f"Order Placed: {datetime.fromtimestamp(order.timestamp).strftime('%Y-%m-%d %H:%M:%S')}", font=("Inter", 9), bg=BG_CARD, fg=TEXT_GRAY).pack(anchor="w", pady=2)
        tk.Label(info_frame, text=f"Current Status: {order.status.upper()}", font=("Inter", 9, "bold"), bg=BG_CARD, fg=STATUS_COLORS.get(order.status, TEXT_WHITE)).pack(anchor="w", pady=2)
        if order.notes:
            tk.Label(info_frame, text=f"Notes: {order.notes}", font=("Inter", 9, "italic"), bg=BG_CARD, fg=TEXT_YELLOW).pack(anchor="w", pady=2)
            
        tk.Label(info_frame, text="Ordered Items (Double-click item image to see full size):", font=("Inter", 9, "bold"), bg=BG_CARD, fg=TEXT_WHITE).pack(anchor="w", pady=(15, 5))
        
        items_container = tk.Frame(info_frame, bg=BG_CARD)
        items_container.pack(fill=tk.BOTH, expand=True)
        
        for item in order.items:
            row = tk.Frame(items_container, bg=BG_CARD, pady=4)
            row.pack(fill=tk.X)
            
            # Larger image thumbnail (50x50px)
            thumb = self.get_image(item["image_path"], size=(50, 50))
            t_lbl = tk.Label(row, image=thumb, bg=BG_CARD)
            t_lbl.image = thumb
            t_lbl.pack(side=tk.LEFT, padx=(0, 10))
            
            # Double click handler to view full size
            t_lbl.bind("<Double-Button-1>", lambda event, path=item["image_path"]: self.open_full_image_viewer(path))
            
            desc = f"{item['quantity']}x {item['menu_item']} ({item['size']}) | Sugar: {item['sugar']} | Ice: {item['ice']}"
            if item["addons"]:
                desc += f"\nAddons: {', '.join(item['addons'])}"
            tk.Label(row, text=desc, font=("Inter", 9), bg=BG_CARD, fg=TEXT_WHITE, justify=tk.LEFT).pack(side=tk.LEFT)
            
            price_txt = f"₱{item['subtotal']:.2f}"
            tk.Label(row, text=price_txt, font=("Inter", 10, "bold"), bg=BG_CARD, fg=TEXT_GREEN).pack(side=tk.RIGHT)

    def open_full_image_viewer(self, path):
        viewer = tk.Toplevel(self)
        viewer.title("Full Size Viewer")
        viewer.geometry("400x400")
        viewer.configure(bg=BG_DARK)
        
        photo = self.get_image(path, size=(350, 350))
        lbl = tk.Label(viewer, image=photo, bg=BG_DARK)
        lbl.image = photo
        lbl.pack(expand=True, fill=tk.BOTH, padx=25, pady=25)

    def update_order(self, order_id, status):
        if self.order_system.update_order_status(order_id, status):
            self.show_admin_dashboard()

    def draw_shop_revenue_pie(self, canvas, revenue_by_shop):
        canvas.delete("all")
        
        if not revenue_by_shop:
            canvas.create_text(185, 110, text="No Completed Sales Data Yet", fill=TEXT_GRAY, font=("Inter", 10, "bold"))
            return
            
        total = sum(revenue_by_shop.values())
        if total == 0:
            canvas.create_text(185, 110, text="No completed sales.", fill=TEXT_GRAY, font=("Inter", 10))
            return
            
        # Draw Pie Segments
        colors = ["#FF6B35", "#8B4513", "#2ECC71", "#e74c3c", "#9b59b6"]
        start_angle = 0
        
        cx, cy, r = 120, 110, 80
        idx = 0
        
        for name, value in revenue_by_shop.items():
            if value <= 0:
                continue
            extent = (value / total) * 360
            color = colors[idx % len(colors)]
            
            # Draw arc segment
            canvas.create_arc(cx - r, cy - r, cx + r, cy + r, start=start_angle, extent=extent, fill=color, outline="white", width=1)
            
            # Draw Legend
            lx, ly = 230, 40 + (idx * 25)
            canvas.create_rectangle(lx, ly, lx + 12, ly + 12, fill=color, outline="white")
            
            percent = (value / total) * 100
            canvas.create_text(lx + 20, ly + 6, text=f"{name.split()[0]} ({percent:.1f}%)", fill=TEXT_WHITE, font=("Inter", 8), anchor="w")
            
            start_angle += extent
            idx += 1

    def poll_new_orders(self):
        while not self.stop_threads:
            time.sleep(5)
            # Fetch orders from file system
            try:
                self.order_system.load_orders()
                current_count = len(self.order_system.orders)
                if current_count > self.last_order_count:
                    # New order detected!
                    self.last_order_count = current_count
                    # Sound notification
                    try:
                        winsound.PlaySound("SystemAsterisk", winsound.SND_ALIAS | winsound.SND_ASYNC)
                    except:
                        pass
                        
                    if self.current_view == "admin":
                        self.show_admin_dashboard()
            except Exception as e:
                print(f"Polling error: {e}")

    def destroy(self):
        self.stop_threads = True
        super().destroy()

# Fallback helper to allow offline mode without errors
def ImageDraw_Draw_Fallback(img):
    return ImageDraw.Draw(img)

if __name__ == "__main__":
    app = FoodOrderingApp()
    app.mainloop()
