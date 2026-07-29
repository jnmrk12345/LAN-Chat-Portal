# -*- coding: utf-8 -*-
import os
from PIL import Image, ImageDraw, ImageFont
import menu_data

def get_font(size):
    # Try to load a standard system font, fallback to default
    font_paths = [
        "arial.ttf", "arialbd.ttf", 
        "msyh.ttc", "simhei.ttf",
        "C:\\Windows\\Fonts\\arial.ttf",
        "C:\\Windows\\Fonts\\msyh.ttc"
    ]
    for p in font_paths:
        try:
            return ImageFont.truetype(p, size)
        except IOError:
            continue
    return ImageFont.load_default()

def draw_text_centered(draw, text, cx, cy, font, fill="white"):
    try:
        # Pillow >= 10.0.0
        bbox = draw.textbbox((0, 0), text, font=font)
        w = bbox[2] - bbox[0]
        h = bbox[3] - bbox[1]
    except AttributeError:
        try:
            # Pillow < 10.0.0
            w, h = draw.textsize(text, font=font)
        except AttributeError:
            try:
                w, h = font.getsize(text)
            except AttributeError:
                w = len(text) * font.size * 0.6
                h = font.size
    x = cx - w / 2
    y = cy - h / 2
    draw.text((x, y), text, fill=fill, font=font)

def draw_text_topright(draw, text, rx, ry, font, fill=(255, 255, 255, 100)):
    try:
        bbox = draw.textbbox((0, 0), text, font=font)
        w = bbox[2] - bbox[0]
    except AttributeError:
        try:
            w, _ = draw.textsize(text, font=font)
        except AttributeError:
            try:
                w, _ = font.getsize(text)
            except AttributeError:
                w = len(text) * font.size * 0.6
    x = rx - w
    y = ry
    draw.text((x, y), text, fill=fill, font=font)

def generate_logo(shop_name, brand_color, logo_emoji, output_path):
    img = Image.new("RGBA", (150, 150), color=brand_color)
    draw = ImageDraw.Draw(img)
    
    # Draw a simple circle as the logo outline
    draw.ellipse([15, 15, 135, 135], outline="white", width=4)
    
    # Draw Emoji
    emoji_font = get_font(50)
    draw_text_centered(draw, logo_emoji, 75, 70, emoji_font, "white")
    
    # Draw shop name at the bottom
    text_font = get_font(12)
    short_name = shop_name.split()[0]
    draw_text_centered(draw, short_name, 75, 115, text_font, "white")
    
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    img.save(output_path, "PNG")
    print(f"Generated logo for {shop_name} at {output_path}")

def generate_item_image(shop_slug, item_name, emoji, brand_color, output_path):
    # 150x150 pixels
    img = Image.new("RGBA", (150, 150), color=brand_color)
    draw = ImageDraw.Draw(img)
    
    # Draw border
    draw.rectangle([0, 0, 149, 149], outline="white", width=2)
    
    # Draw large emoji in the center
    emoji_font = get_font(48)
    draw_text_centered(draw, emoji, 75, 60, emoji_font, "white")
    
    # Draw item name at the bottom
    # Split name to wrap if too long
    words = item_name.split()
    line1 = ""
    line2 = ""
    if len(words) > 2:
        line1 = " ".join(words[:2])
        line2 = " ".join(words[2:])
    elif len(words) == 2:
        line1 = words[0]
        line2 = words[1]
    else:
        line1 = words[0]
        
    name_font = get_font(10)
    if line2:
        draw_text_centered(draw, line1, 75, 115, name_font, "white")
        draw_text_centered(draw, line2, 75, 130, name_font, "white")
    else:
        draw_text_centered(draw, line1, 75, 120, name_font, "white")
        
    # Draw watermark in the top-right corner
    watermark_font = get_font(8)
    draw_text_topright(draw, shop_slug.upper(), 140, 10, watermark_font, (255, 255, 255, 100))
    
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    img.save(output_path, "PNG")
    print(f"Generated menu image: {item_name} at {output_path}")

def run_image_generation():
    assets_dir = "assets/menu_images"
    os.makedirs(assets_dir, exist_ok=True)
    
    print("Checking and generating menu images...")
    
    for shop_slug, shop_data in menu_data.SHOPS.items():
        name = shop_data["name"]
        color = shop_data["brand_color"]
        emoji = shop_data["logo_emoji"]
        logo_path = shop_data["logo_image"]
        
        # Generate shop logo
        if not os.path.exists(logo_path):
            generate_logo(name, color, emoji, logo_path)
            
        # Generate item images
        for category, items in shop_data["categories"].items():
            for item in items:
                item_path = item["image"]
                item_name = item["name"]
                item_emoji = item["emoji"]
                
                if not os.path.exists(item_path):
                    generate_item_image(shop_slug, item_name, item_emoji, color, item_path)
                    
    print("Image generation complete.")

if __name__ == "__main__":
    run_image_generation()
