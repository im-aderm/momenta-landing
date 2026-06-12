"use client";

import { useEffect, useRef } from "react";

interface MomentaCanvasProps {
  scrollProgress: number; // passed from page component (0 to 1)
  onFpsChange?: (fps: number) => void;
  onProgress?: (progress: number) => void;
  onLoaded?: () => void;
}

const TOTAL_FRAMES = 300;

export default function MomentaCanvas({
  scrollProgress,
  onFpsChange,
  onProgress,
  onLoaded,
}: MomentaCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<HTMLImageElement[]>([]);
  const scrollProgressRef = useRef(0);
  const currentScrollRef = useRef(0);
  const idleOffsetRef = useRef(0);
  const lastScrollTimeRef = useRef(0);
  const lastReportedScrollRef = useRef(0);
  const requestRef = useRef<number | null>(null);
  
  // Performance caching refs
  const dimensionsRef = useRef({ width: 0, height: 0, dpr: 1 });
  const lastTimeRef = useRef<number | null>(null);
  const lastDrawnFrameRef = useRef<number>(-1);
  const frameCountRef = useRef(0);

  // Keep scroll progress updated in ref for immediate access in the tick loop
  useEffect(() => {
    if (scrollProgress !== lastReportedScrollRef.current) {
      lastScrollTimeRef.current = performance.now();
      lastReportedScrollRef.current = scrollProgress;
    }
    scrollProgressRef.current = scrollProgress;
  }, [scrollProgress]);

  // Preload all 300 images with priority for first 60 frames
  useEffect(() => {
    let loadedCount = 0;
    let essentialLoadedCount = 0;
    const ESSENTIAL_FRAMES = 60; // Enough for hero and first interaction
    const images: HTMLImageElement[] = [];

    const handleLoadOrError = (isEssential: boolean) => {
      loadedCount++;
      if (isEssential) essentialLoadedCount++;

      // We normalize progress to the "Essential" count for the preloader UI
      // This ensures the bar reaches 100% when the site is actually ready to show
      const visualPercent = Math.min(100, Math.round((essentialLoadedCount / ESSENTIAL_FRAMES) * 100));
      
      if (onProgress) {
        onProgress(visualPercent);
      }

      // We signal "Loaded" once essential frames are ready (first 60)
      if (essentialLoadedCount === ESSENTIAL_FRAMES) {
        if (onLoaded) {
          onLoaded();
        }
      }
    };

    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      const frameNum = String(i).padStart(3, "0");
      const isEssential = i <= ESSENTIAL_FRAMES;
      
      img.src = `/hero-video-frames/frame-${frameNum}.jpg`;
      img.onload = () => handleLoadOrError(isEssential);
      img.onerror = () => handleLoadOrError(isEssential);
      images.push(img);
    }

    imagesRef.current = images;

    // Cleanup images
    return () => {
      images.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
    };
  }, [onProgress, onLoaded]);

  // Optimized drawing helper
  const drawFrame = (
    ctx: CanvasRenderingContext2D,
    progress: number,
    idleOffset: number
  ) => {
    const { width, height } = dimensionsRef.current;
    if (width === 0 || height === 0) return;

    // Combine scroll progress with idle drift for continuous motion
    const baseFrameIndex = progress * (TOTAL_FRAMES - 1);
    const frameIndex = Math.floor((baseFrameIndex + idleOffset) % TOTAL_FRAMES);

    // DIRTY CHECK: Skip drawing if we're already showing this frame
    if (frameIndex === lastDrawnFrameRef.current) return;

    const img = imagesRef.current[frameIndex];
    if (!img || !img.complete) return;

    const imgWidth = img.naturalWidth;
    const imgHeight = img.naturalHeight;
    const imgRatio = imgWidth / imgHeight;
    const canvasRatio = width / height;

    let drawWidth, drawHeight, drawX, drawY;

    if (canvasRatio > imgRatio) {
      drawWidth = width;
      drawHeight = width / imgRatio;
      drawX = 0;
      drawY = (height - drawHeight) * 0.5;
    } else {
      drawWidth = height * imgRatio;
      drawHeight = height;
      drawX = (width - drawWidth) * 0.5;
      drawY = 0;
    }

    // No clearRect needed for full-bleed JPEGs, saves fill performance
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
    
    // Update last drawn frame
    lastDrawnFrameRef.current = frameIndex;
  };

  // Canvas resize handler — cache dimensions here to avoid layout thrashing in tick
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      // PERFORMANCE: Cap DPR at 1.5 to reduce pixel fill workload on mobile
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      
      dimensionsRef.current = { width, height, dpr };

      const ctx = canvas.getContext("2d", { alpha: false });
      if (ctx) {
        ctx.scale(dpr, dpr);
        // Force a redraw on resize
        lastDrawnFrameRef.current = -1;
        drawFrame(ctx, currentScrollRef.current, idleOffsetRef.current);
      }
    };

    window.addEventListener("resize", handleResize);
    handleResize(); // Initial measurement

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  // Main animation / tick loop
  useEffect(() => {
    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        requestRef.current = requestAnimationFrame(tick);
        return;
      }

      const ctx = canvas.getContext("2d", { alpha: false }); // Disable alpha for better performance
      if (!ctx) {
        requestRef.current = requestAnimationFrame(tick);
        return;
      }

      // Smooth lerp scroll progress
      // Use a slightly faster lerp (0.12) for more responsiveness
      currentScrollRef.current += (scrollProgressRef.current - currentScrollRef.current) * 0.12;
      if (Math.abs(scrollProgressRef.current - currentScrollRef.current) < 0.0001) {
        currentScrollRef.current = scrollProgressRef.current;
      }

      // Handle Idle Drift Logic
      const isIdle = now - lastScrollTimeRef.current > 2000;
      if (isIdle) {
        idleOffsetRef.current += 0.25;
      } else {
        idleOffsetRef.current *= 0.85;
        if (idleOffsetRef.current < 0.05) idleOffsetRef.current = 0;
      }

      const { dpr } = dimensionsRef.current;
      
      ctx.save();
      // Ensure we only scale once if dpr is valid
      if (dpr > 1) ctx.scale(dpr, dpr);
      drawFrame(ctx, currentScrollRef.current, idleOffsetRef.current);
      ctx.restore();

      // Monitor performance and report FPS
      frameCountRef.current++;
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
      if (now - lastTimeRef.current >= 1000) {
        const measuredFps = Math.round((frameCountRef.current * 1000) / (now - lastTimeRef.current));
        if (onFpsChange) {
          onFpsChange(measuredFps);
        }
        frameCountRef.current = 0;
        lastTimeRef.current = now;
      }

      requestRef.current = requestAnimationFrame(tick);
    };

    requestRef.current = requestAnimationFrame(tick);

    return () => {
      if (requestRef.current) {
        cancelAnimationFrame(requestRef.current);
      }
    };
  }, [onFpsChange]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute top-0 left-0 w-full h-full overflow-hidden"
      style={{ pointerEvents: "none", zIndex: 0 }}
    />
  );
}
