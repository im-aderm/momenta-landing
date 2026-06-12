import os
import math
import random
from PIL import Image, ImageDraw, ImageFilter

def main():
    width = 1280
    height = 720
    total_frames = 300
    output_dir = "public/hero-frames"
    os.makedirs(output_dir, exist_ok=True)
    
    # Set seed for reproducibility
    random.seed(42)
    
    # 1. Define a background starfield (fixed stars)
    num_bg_stars = 150
    bg_stars = []
    for _ in range(num_bg_stars):
        x = random.randint(0, width)
        y = random.randint(0, height)
        size = random.choice([1, 2, 3])
        opacity = random.randint(30, 150) # out of 255
        bg_stars.append((x, y, size, opacity))
        
    # 2. Define the main constellation nodes
    # We want them nicely distributed but forming an interesting shape
    num_nodes = 14
    nodes_base = []
    # Create some circular layout with randomness
    center_x, center_y = width / 2, height / 2
    radius = 220
    for i in range(num_nodes):
        angle = (i / num_nodes) * 2 * math.pi + random.uniform(-0.2, 0.2)
        r = radius * random.uniform(0.7, 1.3)
        x = center_x + r * math.cos(angle)
        y = center_y + r * math.sin(angle)
        
        # Color profile for the node (cyan, purple, orange/warm accents)
        if i % 3 == 0:
            color = (34, 211, 238) # Cyan
        elif i % 3 == 1:
            color = (192, 132, 252) # Purple/Orchid
        else:
            color = (251, 146, 60) # Warm Orange
            
        nodes_base.append({
            'x': x,
            'y': y,
            'color': color,
            'phase_offset': random.uniform(0, 2 * math.pi),
            'speed': random.uniform(0.01, 0.02)
        })

    # Define potential connections (nodes close to each other)
    connections = []
    for i in range(num_nodes):
        for j in range(i + 1, num_nodes):
            x1, y1 = nodes_base[i]['x'], nodes_base[i]['y']
            x2, y2 = nodes_base[j]['x'], nodes_base[j]['y']
            dist = math.hypot(x1 - x2, y1 - y2)
            if dist < 320: # Connect nodes within range
                connections.append((i, j, dist))

    print(f"Generating {total_frames} frames in {output_dir}...")
    
    for f in range(total_frames):
        # Progress ranges from 0.0 to 1.0
        t = f / (total_frames - 1)
        
        # Create base image (Deep night sky gradient)
        # Gradient from top-left dark zinc to bottom-right deep slate/indigo
        base_img = Image.new("RGB", (width, height), (9, 9, 11)) # dark slate zinc-950
        draw = ImageDraw.Draw(base_img, "RGBA")
        
        # Draw soft background gradient
        # Let's draw some large blurred ambient lights to give high-end glassmorphism look
        # We draw them on a separate layer, blur it, and paste it
        ambient_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        ambient_draw = ImageDraw.Draw(ambient_layer)
        
        # Shifting warm and cool ambient glows
        cyan_x = int(width * 0.3 + 50 * math.sin(f * 0.015))
        cyan_y = int(height * 0.4 + 40 * math.cos(f * 0.01))
        orchid_x = int(width * 0.7 + 60 * math.cos(f * 0.01))
        orchid_y = int(height * 0.6 + 50 * math.sin(f * 0.012))
        
        # Draw large cyan glow
        cyan_r = int(250 + 50 * math.sin(f * 0.02))
        ambient_draw.ellipse(
            [cyan_x - cyan_r, cyan_y - cyan_r, cyan_x + cyan_r, cyan_y + cyan_r],
            fill=(6, 182, 212, int(18 * (1.0 - t * 0.3))) # soft cyan, slightly fades
        )
        
        # Draw large orchid glow
        orchid_r = int(280 + 40 * math.cos(f * 0.018))
        ambient_draw.ellipse(
            [orchid_x - orchid_r, orchid_y - orchid_r, orchid_x + orchid_r, orchid_y + orchid_r],
            fill=(168, 85, 247, int(15 * (1.0 - t * 0.2))) # soft orchid
        )
        
        # As sequence progresses, a warm golden/orange memory center glows in the center
        if t > 0.4:
            warm_t = (t - 0.4) / 0.6 # 0.0 to 1.0
            warm_r = int(180 + 70 * math.sin(f * 0.03))
            warm_alpha = int(25 * warm_t)
            ambient_draw.ellipse(
                [width/2 - warm_r, height/2 - warm_r, width/2 + warm_r, height/2 + warm_r],
                fill=(251, 146, 60, warm_alpha) # warm orange memory glow
            )
            
        # Blur the ambient lights
        blurred_ambient = ambient_layer.filter(ImageFilter.GaussianBlur(80))
        base_img.paste(blurred_ambient, (0, 0), blurred_ambient)
        
        # Create layer for stars, nodes, and lines
        drawing_layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
        layer_draw = ImageDraw.Draw(drawing_layer)
        
        # Draw background stars
        for sx, sy, ssize, sopacity in bg_stars:
            # Stars twinkle slightly based on frame
            twinkle = math.sin(f * 0.1 + sx) * 0.3 + 0.7
            star_opacity = int(sopacity * twinkle)
            layer_draw.ellipse(
                [sx - ssize, sy - ssize, sx + ssize, sy + ssize],
                fill=(255, 255, 255, star_opacity)
            )
            
        # Calculate animated positions of the main nodes
        current_nodes = []
        for i, node in enumerate(nodes_base):
            # Float movement
            float_x = 20 * math.sin(f * node['speed'] + node['phase_offset'])
            float_y = 20 * math.cos(f * node['speed'] * 1.1 + node['phase_offset'])
            # Add slight global parallax zoom out as we scroll
            scale = 1.0 - 0.12 * t
            cur_x = center_x + (node['x'] - center_x) * scale + float_x
            cur_y = center_y + (node['y'] - center_y) * scale + float_y
            current_nodes.append((cur_x, cur_y, node['color']))

        # Draw connection lines (Tapestry/Constellation lines)
        # Phase 1: 0% to 25% scroll (frames 0 to 75) - lines are faint/invisible
        # Phase 2: 25% to 70% scroll (frames 75 to 210) - lines grow and connect
        # Phase 3: 70% to 100% scroll (frames 210 to 300) - lines are solid and pulse
        
        if f > 60:
            # Calculate line opacity
            if f <= 220:
                line_progress = (f - 60) / 160.0
            else:
                line_progress = 1.0
                
            for i, j, dist in connections:
                x1, y1, col1 = current_nodes[i]
                x2, y2, col2 = current_nodes[j]
                
                # Dynamic drawing progress: lines can draw outwards from center
                # Line opacity pulses and scales
                pulse = 0.8 + 0.2 * math.sin(f * 0.04 + dist)
                alpha = int(110 * line_progress * pulse)
                
                # Interpolate color between the two nodes
                mid_r = int((col1[0] + col2[0]) / 2)
                mid_g = int((col1[1] + col2[1]) / 2)
                mid_b = int((col1[2] + col2[2]) / 2)
                
                # Draw main thin connection line
                layer_draw.line(
                    [(x1, y1), (x2, y2)],
                    fill=(mid_r, mid_g, mid_b, alpha),
                    width=2
                )
                
                # Add a faint glow line behind it
                layer_draw.line(
                    [(x1, y1), (x2, y2)],
                    fill=(mid_r, mid_g, mid_b, int(alpha * 0.45)),
                    width=5
                )

        # Draw main nodes
        for i, (nx, ny, col) in enumerate(current_nodes):
            # Dynamic size pulse
            pulse = 1.0 + 0.15 * math.sin(f * 0.05 + i)
            base_r = 7 * pulse
            
            # Glow layers (soft radiating circles)
            glow_opacity_mult = 1.0
            if t > 0.8:
                glow_opacity_mult = 1.0 - (t - 0.8) / 0.2 * 0.4 # fades slightly at the very end
                
            for glow_step in range(4):
                g_rad = base_r + (glow_step + 1) * 6
                g_alpha = int(45 / (glow_step + 1) * glow_opacity_mult)
                layer_draw.ellipse(
                    [nx - g_rad, ny - g_rad, nx + g_rad, ny + g_rad],
                    fill=(col[0], col[1], col[2], g_alpha)
                )
                
            # Sharp bright inner core
            layer_draw.ellipse(
                [nx - base_r, ny - base_r, nx + base_r, ny + base_r],
                fill=(255, 255, 255, 240)
            )
            layer_draw.ellipse(
                [nx - (base_r-3), ny - (base_r-3), nx + (base_r-3), ny + (base_r-3)],
                fill=col
            )
            
        # Draw central unified glow indicator in Phase 3
        if t > 0.7:
            unify_t = (t - 0.7) / 0.3
            unify_r = int(50 * unify_t)
            # Faint network core concentric rings pulsing outwards
            pulse_ring = (f % 40) / 40.0
            ring_r = int(120 * pulse_ring)
            ring_alpha = int(60 * (1.0 - pulse_ring) * unify_t)
            layer_draw.ellipse(
                [width/2 - ring_r, height/2 - ring_r, width/2 + ring_r, height/2 + ring_r],
                outline=(251, 146, 60, ring_alpha),
                width=2
            )

        # Merge layers
        base_img.paste(drawing_layer, (0, 0), drawing_layer)
        
        # Save as JPEG
        frame_name = f"ezgif-frame-{f+1:03d}.jpg"
        file_path = os.path.join(output_dir, frame_name)
        base_img.save(file_path, "JPEG", quality=85)
        
        if (f + 1) % 50 == 0:
            print(f"Generated {f+1}/{total_frames} frames...")

    print("Successfully generated all 300 frames!")

if __name__ == "__main__":
    main()
