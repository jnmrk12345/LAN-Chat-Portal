# -*- coding: utf-8 -*-
import json
import os

# Menu data for the food and beverage ordering system

SHOPS = {
    "coco": {
        "name": "COCO Bubble Tea and Juice",
        "brand_color": "#FF6B35",  # Orange
        "logo_emoji": "🧋",
        "logo_image": "assets/menu_images/coco_logo.png",
        "categories": {
            "Milk Tea Category": [
                {"name": "Classic Milk Tea", "price": 95, "image": "assets/menu_images/coco_classic_milk_tea.png", "emoji": "🧋"},
                {"name": "Wintermelon Milk Tea", "price": 100, "image": "assets/menu_images/coco_wintermelon_milk_tea.png", "emoji": "🧋"},
                {"name": "Okinawa Milk Tea", "price": 105, "image": "assets/menu_images/coco_okinawa_milk_tea.png", "emoji": "🧋"},
                {"name": "Taro Milk Tea", "price": 110, "image": "assets/menu_images/coco_taro_milk_tea.png", "emoji": "🟣"},
                {"name": "Matcha Milk Tea", "price": 115, "image": "assets/menu_images/coco_matcha_milk_tea.png", "emoji": "🍵"},
                {"name": "Chocolate Milk Tea", "price": 100, "image": "assets/menu_images/coco_chocolate_milk_tea.png", "emoji": "🍫"},
                {"name": "Red Bean Milk Tea", "price": 105, "image": "assets/menu_images/coco_red_bean_milk_tea.png", "emoji": "𫛞"}
            ],
            "Fruit Tea Category": [
                {"name": "Passion Fruit Tea", "price": 85, "image": "assets/menu_images/coco_passion_fruit_tea.png", "emoji": "🍈"},
                {"name": "Mango Fruit Tea", "price": 90, "image": "assets/menu_images/coco_mango_fruit_tea.png", "emoji": "🥭"},
                {"name": "Lychee Fruit Tea", "price": 90, "image": "assets/menu_images/coco_lychee_fruit_tea.png", "emoji": "🍑"},
                {"name": "Lemon Fruit Tea", "price": 80, "image": "assets/menu_images/coco_lemon_fruit_tea.png", "emoji": "🍋"},
                {"name": "Grapefruit Tea", "price": 95, "image": "assets/menu_images/coco_grapefruit_tea.png", "emoji": "🍊"},
                {"name": "Peach Fruit Tea", "price": 85, "image": "assets/menu_images/coco_peach_fruit_tea.png", "emoji": "🍑"}
            ],
            "Signature Drinks": [
                {"name": "Brown Sugar Pearl Milk", "price": 120, "image": "assets/menu_images/coco_brown_sugar_pearl.png", "emoji": "🤎"},
                {"name": "Tiger Sugar Milk", "price": 125, "image": "assets/menu_images/coco_tiger_sugar.png", "emoji": "🐯"},
                {"name": "Cheese Foam Tea", "price": 130, "image": "assets/menu_images/coco_cheese_foam.png", "emoji": "🧀"},
                {"name": "Oreo Milk Tea", "price": 120, "image": "assets/menu_images/coco_oreo_milk_tea.png", "emoji": "🍪"}
            ],
            "Coffee Series": [
                {"name": "Coffee Milk Tea", "price": 110, "image": "assets/menu_images/coco_coffee_milk_tea.png", "emoji": "☕"},
                {"name": "Mocha Milk Tea", "price": 115, "image": "assets/menu_images/coco_mocha_milk_tea.png", "emoji": "☕"},
                {"name": "Caramel Macchiato", "price": 125, "image": "assets/menu_images/coco_caramel_macchiato.png", "emoji": "☕"}
            ]
        }
    },
    "zus": {
        "name": "Zus Coffee",
        "brand_color": "#8B4513",  # Brown
        "logo_emoji": "☕",
        "logo_image": "assets/menu_images/zus_logo.png",
        "categories": {
            "Signature Coffee": [
                {"name": "Zus Signature Latte", "price": 130, "image": "assets/menu_images/zus_signature_latte.png", "emoji": "☕"},
                {"name": "Spanish Latte", "price": 140, "image": "assets/menu_images/zus_spanish_latte.png", "emoji": "☕"},
                {"name": "Butterscotch Latte", "price": 145, "image": "assets/menu_images/zus_butterscotch_latte.png", "emoji": "🍯"},
                {"name": "Hazelnut Latte", "price": 145, "image": "assets/menu_images/zus_hazelnut_latte.png", "emoji": "🌰"},
                {"name": "Vietnamese Coffee", "price": 135, "image": "assets/menu_images/zus_vietnamese_coffee.png", "emoji": "☕"},
                {"name": "Coconut Latte", "price": 140, "image": "assets/menu_images/zus_coconut_latte.png", "emoji": "🥥"}
            ],
            "Non-Coffee": [
                {"name": "Matcha Latte", "price": 135, "image": "assets/menu_images/zus_matcha_latte.png", "emoji": "🍵"},
                {"name": "Chocolate Frappe", "price": 150, "image": "assets/menu_images/zus_chocolate_frappe.png", "emoji": "🍫"},
                {"name": "Strawberry Milk", "price": 130, "image": "assets/menu_images/zus_strawberry_milk.png", "emoji": "🍓"},
                {"name": "Taro Frappe", "price": 155, "image": "assets/menu_images/zus_taro_frappe.png", "emoji": "🟣"},
                {"name": "Mango Yogurt", "price": 140, "image": "assets/menu_images/zus_mango_yogurt.png", "emoji": "🥭"},
                {"name": "Cookies and Cream", "price": 150, "image": "assets/menu_images/zus_cookies_cream.png", "emoji": "🍪"}
            ],
            "Tea Collection": [
                {"name": "Earl Grey Tea", "price": 120, "image": "assets/menu_images/zus_earl_grey.png", "emoji": "🫖"},
                {"name": "Jasmine Green Tea", "price": 115, "image": "assets/menu_images/zus_jasmine_green.png", "emoji": "🍵"},
                {"name": "Peach Tea", "price": 125, "image": "assets/menu_images/zus_peach_tea.png", "emoji": "🍑"},
                {"name": "Lychee Tea", "price": 125, "image": "assets/menu_images/zus_lychee_tea.png", "emoji": "🍑"}
            ],
            "Premium Series": [
                {"name": "Pour Over Coffee", "price": 160, "image": "assets/menu_images/zus_pour_over.png", "emoji": "☕"},
                {"name": "Cold Brew", "price": 155, "image": "assets/menu_images/zus_cold_brew.png", "emoji": "🧊"},
                {"name": "Affogato", "price": 170, "image": "assets/menu_images/zus_affogato.png", "emoji": "🍨"},
                {"name": "Nitro Coffee", "price": 180, "image": "assets/menu_images/zus_nitro_coffee.png", "emoji": "💨"}
            ]
        }
    },
    "pickup": {
        "name": "Pickup Coffee",
        "brand_color": "#2ECC71",  # Green
        "logo_emoji": "🟢",
        "logo_image": "assets/menu_images/pickup_logo.png",
        "categories": {
            "Classic Coffee": [
                {"name": "Americano", "price": 100, "image": "assets/menu_images/pickup_americano.png", "emoji": "☕"},
                {"name": "Latte", "price": 110, "image": "assets/menu_images/pickup_latte.png", "emoji": "☕"},
                {"name": "Cappuccino", "price": 110, "image": "assets/menu_images/pickup_cappuccino.png", "emoji": "☕"},
                {"name": "Mocha", "price": 120, "image": "assets/menu_images/pickup_mocha.png", "emoji": "☕"},
                {"name": "Caramel Macchiato", "price": 125, "image": "assets/menu_images/pickup_caramel_macchiato.png", "emoji": "☕"},
                {"name": "Flat White", "price": 115, "image": "assets/menu_images/pickup_flat_white.png", "emoji": "☕"}
            ],
            "Flavored Coffee": [
                {"name": "Vanilla Latte", "price": 130, "image": "assets/menu_images/pickup_vanilla_latte.png", "emoji": "🍦"},
                {"name": "Hazelnut Latte", "price": 130, "image": "assets/menu_images/pickup_hazelnut_latte.png", "emoji": "🌰"},
                {"name": "Caramel Latte", "price": 130, "image": "assets/menu_images/pickup_caramel_latte.png", "emoji": "🍮"},
                {"name": "Irish Cream Latte", "price": 135, "image": "assets/menu_images/pickup_irish_cream.png", "emoji": "🍀"},
                {"name": "Salted Caramel", "price": 135, "image": "assets/menu_images/pickup_salted_caramel.png", "emoji": "🧂"}
            ],
            "Coolers & Frappes": [
                {"name": "Coffee Frappe", "price": 140, "image": "assets/menu_images/pickup_coffee_frappe.png", "emoji": "🧊"},
                {"name": "Mocha Frappe", "price": 145, "image": "assets/menu_images/pickup_mocha_frappe.png", "emoji": "🧊"},
                {"name": "Matcha Frappe", "price": 150, "image": "assets/menu_images/pickup_matcha_frappe.png", "emoji": "🍵"},
                {"name": "Strawberry Cooler", "price": 135, "image": "assets/menu_images/pickup_strawberry_cooler.png", "emoji": "🍓"},
                {"name": "Blue Lemonade", "price": 120, "image": "assets/menu_images/pickup_blue_lemonade.png", "emoji": "💙"}
            ],
            "Non-Coffee": [
                {"name": "Hot Chocolate", "price": 110, "image": "assets/menu_images/pickup_hot_chocolate.png", "emoji": "🍫"},
                {"name": "Matcha Latte", "price": 125, "image": "assets/menu_images/pickup_matcha_latte.png", "emoji": "🍵"},
                {"name": "Chai Tea Latte", "price": 120, "image": "assets/menu_images/pickup_chai_tea.png", "emoji": "🫖"},
                {"name": "Strawberry Milk", "price": 115, "image": "assets/menu_images/pickup_strawberry_milk.png", "emoji": "🍓"}
            ]
        }
    }
}

ADDONS = {
    "Pearls/Boba": 20,
    "Coconut Jelly": 20,
    "Coffee Jelly": 25,
    "Cheese Foam": 30,
    "Oreo Crush": 25,
    "Aloe Vera": 20,
    "Red Bean": 25,
    "Pudding": 30,
    "Grass Jelly": 20
}

SIZES = {
    "Medium": 0,
    "Large": 20,
    "Extra Large": 35
}

SUGAR_LEVELS = ["0%", "25%", "50%", "75%", "100%"]
ICE_LEVELS = ["No Ice", "Less Ice", "Normal Ice", "Extra Ice"]

MENU_JSON_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "menu_data.json")

def save_menu_data():
    data = {
        "SHOPS": SHOPS,
        "ADDONS": ADDONS,
        "SIZES": SIZES,
        "SUGAR_LEVELS": SUGAR_LEVELS,
        "ICE_LEVELS": ICE_LEVELS
    }
    try:
        with open(MENU_JSON_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        return True
    except Exception as e:
        print(f"Error saving menu data: {e}")
        return False

def load_menu_data():
    global SHOPS, ADDONS, SIZES, SUGAR_LEVELS, ICE_LEVELS
    if os.path.exists(MENU_JSON_FILE):
        try:
            with open(MENU_JSON_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                if "SHOPS" in data:
                    SHOPS.clear()
                    SHOPS.update(data["SHOPS"])
                if "ADDONS" in data:
                    ADDONS.clear()
                    ADDONS.update(data["ADDONS"])
                if "SIZES" in data:
                    SIZES.clear()
                    SIZES.update(data["SIZES"])
                if "SUGAR_LEVELS" in data:
                    SUGAR_LEVELS.clear()
                    SUGAR_LEVELS.extend(data["SUGAR_LEVELS"])
                if "ICE_LEVELS" in data:
                    ICE_LEVELS.clear()
                    ICE_LEVELS.extend(data["ICE_LEVELS"])
        except Exception as e:
            print(f"Error loading menu data: {e}")

load_menu_data()

