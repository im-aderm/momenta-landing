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

  // Initialize scroll time on mount
  useEffect(() => {
    lastScrollTimeRef.current = Date.now();
  }, []);
  
  // High-performance properties for FPS monitoring
  const lastTimeRef = useRef<number | null>(null);
  const frameCountRef = useRef(0);

  // Keep scroll progress updated in ref for immediate access in the tick loop
  useEffect(() => {
    if (scrollProgress !== lastReportedScrollRef.current) {
      lastScrollTimeRef.current = Date.now();
      lastReportedScrollRef.current = scrollProgress;
    }
    scrollProgressRef.current = scrollProgress;
  }, [scrollProgress]);

  // Preload all 300 images
  useEffect(() => {
    let loadedCount = 0;
    const images: HTMLImageElement[] = [];

    const handleLoadOrError = () => {
      loadedCount++;
      const percent = Math.round((loadedCount / TOTAL_FRAMES) * 100);
      if (onProgress) {
        onProgress(percent);
      }
      if (loadedCount === TOTAL_FRAMES) {
        if (onLoaded) {
          onLoaded();
        }
      }
    };

    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      const frameNum = String(i).padStart(3, "0");
      img.src = `/hero-video-frames/frame-${frameNum}.jpg`;
      img.onload = handleLoadOrError;
      img.onerror = handleLoadOrError;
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

  // Frame drawing helper logic with 'background-size: cover' simulation
  const drawFrame = (
    ctx: CanvasRenderingContext2D,
    progress: number,
    width: number,
    height: number,
    idleOffset: number
  ) => {
    // Combine scroll progress with idle drift for continuous motion
    const baseFrameIndex = progress * (TOTAL_FRAMES - 1);
    const frameIndex = Math.floor((baseFrameIndex + idleOffset) % TOTAL_FRAMES);

    const img = imagesRef.current[frameIndex];
    if (!img || !img.complete || img.naturalWidth === 0) return;

    const imgWidth = img.naturalWidth;
    const imgHeight = img.naturalHeight;
    const imgRatio = imgWidth / imgHeight;
    const canvasRatio = width / height;

    let drawWidth, drawHeight, drawX, drawY;

    if (canvasRatio > imgRatio) {
      drawWidth = width;
      drawHeight = width / imgRatio;
      drawX = 0;
      drawY = (height - drawHeight) / 2;
    } else {
      drawWidth = height * imgRatio;
      drawHeight = height;
      drawX = (width - drawWidth) / 2;
      drawY = 0;
    }

    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
  };

  // Canvas resize handler
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();

      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;

      // Draw the frame immediately after resize to prevent white screen flash
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        drawFrame(ctx, currentScrollRef.current, rect.width, rect.height, idleOffsetRef.current);
      }
    };

    window.addEventListener("resize", handleResize);
    // Initial call after some timeout to allow rendering to complete
    const timer = setTimeout(handleResize, 100);

    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(timer);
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

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        requestRef.current = requestAnimationFrame(tick);
        return;
      }

      // Smooth lerp scroll progress
      currentScrollRef.current += (scrollProgressRef.current - currentScrollRef.current) * 0.08;
      if (Math.abs(scrollProgressRef.current - currentScrollRef.current) < 0.0001) {
        currentScrollRef.current = scrollProgressRef.current;
      }

      // Handle Idle Drift Logic
      const isIdle = Date.now() - lastScrollTimeRef.current > 2000;
      if (isIdle) {
        // Slowly advance frames when user is inactive (0.2 frames per refresh at 60fps ~ 12fps)
        idleOffsetRef.current += 0.2;
      } else {
        // Rapidly but smoothly decay idle offset when user interacts
        idleOffsetRef.current *= 0.9;
        if (idleOffsetRef.current < 0.1) idleOffsetRef.current = 0;
      }

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      
      // Make sure canvas width and height match current client dimensions
      const targetWidth = rect.width * dpr;
      const targetHeight = rect.height * dpr;
      
      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      drawFrame(ctx, currentScrollRef.current, rect.width, rect.height, idleOffsetRef.current);
      ctx.restore();

      // Monitor performance and report FPS
      frameCountRef.current++;
      if (lastTimeRef.current === null) {
        lastTimeRef.current = now;
      }
      if (now - lastTimeRef.current >= 1000) {
        const fps = Math.round((frameCountRef.current * 1000) / (now - lastTimeRef.current));
        if (onFpsChange) {
          onFpsChange(fps);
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
