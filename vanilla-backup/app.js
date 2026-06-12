// Helper: Pad numbers to three digits (e.g. 1 -> "001")
const pad = (num, size) => {
  let s = num + "";
  while (s.length < size) s = "0" + s;
  return s;
};

// --- Web Audio API Cinematic Ambience Generator ---
let audioCtx = null;
let droneOsc1 = null;
let droneOsc2 = null;
let filterNode = null;
let gainNode = null;
let lfo = null;
let isPlaying = false;

function initAmbience() {
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Create nodes
    droneOsc1 = audioCtx.createOscillator();
    droneOsc2 = audioCtx.createOscillator();
    const lfoOsc = audioCtx.createOscillator();
    const lfoGain = audioCtx.createGain();
    filterNode = audioCtx.createBiquadFilter();
    gainNode = audioCtx.createGain();
    
    // Configure oscillators (Deep Sci-Fi Space Drone)
    droneOsc1.type = 'sawtooth';
    droneOsc1.frequency.setValueAtTime(55, audioCtx.currentTime); // A1 note
    
    droneOsc2.type = 'triangle';
    droneOsc2.frequency.setValueAtTime(110.3, audioCtx.currentTime); // A2 note detuned
    
    // LFO to modulate filter cutoff (creates organic wave/breath effect)
    lfoOsc.type = 'sine';
    lfoOsc.frequency.setValueAtTime(0.08, audioCtx.currentTime); // ultra-slow (0.08 Hz)
    lfoGain.gain.setValueAtTime(120, audioCtx.currentTime); // filter range modulation
    
    // Filter
    filterNode.type = 'lowpass';
    filterNode.frequency.setValueAtTime(220, audioCtx.currentTime);
    filterNode.Q.setValueAtTime(3, audioCtx.currentTime);
    
    // Volume Control (Low ambient volume)
    gainNode.gain.setValueAtTime(0, audioCtx.currentTime); // Start silent
    
    // Connections
    droneOsc1.connect(filterNode);
    droneOsc2.connect(filterNode);
    
    lfoOsc.connect(lfoGain);
    lfoGain.connect(filterNode.frequency);
    
    filterNode.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    // Start oscillators
    droneOsc1.start();
    droneOsc2.start();
    lfoOsc.start();
    
  } catch (e) {
    console.error("Web Audio API not supported or blocked: ", e);
  }
}

function toggleAmbience() {
  if (!audioCtx) {
    initAmbience();
  }
  
  const toggleBtn = document.getElementById('audio-toggle');
  
  if (isPlaying) {
    // Fade out and pause
    if (gainNode && audioCtx) {
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.2);
      setTimeout(() => {
        if (!isPlaying && audioCtx.state === 'running') {
          audioCtx.suspend();
        }
      }, 1200);
    }
    toggleBtn.classList.remove('playing');
    isPlaying = false;
  } else {
    // Resume and fade in
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    if (gainNode) {
      gainNode.gain.setValueAtTime(gainNode.gain.value, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 1.5); // safe low volume
    }
    toggleBtn.classList.add('playing');
    isPlaying = true;
  }
}

// Setup audio trigger
document.getElementById('audio-toggle').addEventListener('click', toggleAmbience);


// --- Core Scrollytelling Setup ---
const canvas = document.getElementById('hero-canvas');
const ctx = canvas.getContext('2d');
const scrollWrapper = document.getElementById('scroll-wrapper');
const mainNav = document.getElementById('main-nav');
const sections = document.querySelectorAll('.story-section');
const scrollIndicator = document.getElementById('scroll-indicator');

// Configuration
const totalFrames = 300;
const images = [];
let loadedCount = 0;
let isLoaded = false;

// Interpolation variables for buttery scroll
let targetScrollPercent = 0;
let currentScrollPercent = 0;
const scrollEasing = 0.08; // Easing value for smooth momentum transition

// Preload Images
function preloadImages() {
  const bar = document.getElementById('preloader-bar');
  const percentText = document.getElementById('preloader-percent');
  const statusText = document.getElementById('preloader-status');
  
  const loadingStatusMessages = [
    "INITIALIZING COGNITIVE CORE...",
    "RESOLVING MONOLITHIC MATRIX...",
    "LOADING 300 RESOLUTION NODES...",
    "BUFFERING VECTOR WIREFRAMES...",
    "ASSEMBLING REFRACTIVE SURFACES...",
    "OPTIMIZING LOCAL WEB WORKERS...",
    "SYNCHRONIZING SECURE RAM SHELF...",
    "PREPARING HIGH-DPI CANVAS RENDER..."
  ];

  for (let i = 1; i <= totalFrames; i++) {
    const img = new Image();
    const frameNum = pad(i, 3);
    
    // Source matches the actual hero-frames folder structure
    img.src = `hero-frames/ezgif-frame-${frameNum}.jpg`;
    
    img.onload = () => {
      loadedCount++;
      const progress = Math.round((loadedCount / totalFrames) * 100);
      
      // Update UI bar and text
      bar.style.width = `${progress}%`;
      percentText.innerText = `${progress}%`;
      
      // Rotate status messages every 12% loaded
      const msgIndex = Math.min(Math.floor(progress / (100 / loadingStatusMessages.length)), loadingStatusMessages.length - 1);
      statusText.innerText = loadingStatusMessages[msgIndex];

      if (loadedCount === totalFrames) {
        onAllLoaded();
      }
    };

    img.onerror = () => {
      // In case of any missing frame, bypass and count it to prevent UI hang
      loadedCount++;
      if (loadedCount === totalFrames) {
        onAllLoaded();
      }
    };

    images.push(img);
  }
}

// Fade out preloader and show site
function onAllLoaded() {
  isLoaded = true;
  const preloader = document.getElementById('preloader');
  
  // Animate preloader fadeout
  preloader.style.opacity = '0';
  setTimeout(() => {
    preloader.style.display = 'none';
    preloader.setAttribute('aria-hidden', 'true');
    
    // Apple entrance animation for the Nav
    mainNav.classList.add('scrolled'); // will trigger fade in
  }, 1000);
  
  // Set dimensions and draw initial frame
  resizeCanvas();
  drawFrame(0);
}

// Draw a specific image frame covering the viewport canvas
let lastDrawnFrameIndex = -1;
function drawFrame(index) {
  const frameIndex = Math.min(Math.max(0, Math.floor(index)), totalFrames - 1);
  
  // Performance optimization: only draw if the frame has changed
  if (frameIndex === lastDrawnFrameIndex) return;
  lastDrawnFrameIndex = frameIndex;

  const img = images[frameIndex];
  if (!img || !img.complete) return;

  const imageWidth = img.naturalWidth;
  const imageHeight = img.naturalHeight;
  const canvasWidth = canvas.width;
  const canvasHeight = canvas.height;
  
  const imageRatio = imageWidth / imageHeight;
  const canvasRatio = canvasWidth / canvasHeight;
  
  let drawWidth, drawHeight, drawX, drawY;

  // background-size: cover simulation logic
  if (canvasRatio > imageRatio) {
    drawWidth = canvasWidth;
    drawHeight = canvasWidth / imageRatio;
    drawX = 0;
    drawY = (canvasHeight - drawHeight) / 2;
  } else {
    drawWidth = canvasHeight * imageRatio;
    drawHeight = canvasHeight;
    drawX = (canvasWidth - drawWidth) / 2;
    drawY = 0;
  }

  // Draw frame on screen
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);
  ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
}

// Handle canvas resizing for sharp rendering
function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  
  // Scale back down via CSS to keep the viewport dimensions
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  
  // Reset context transform scaling to handle device pixel ratio correctly
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  
  if (isLoaded) {
    const currentFrame = Math.floor(currentScrollPercent * (totalFrames - 1));
    drawFrame(currentFrame);
  }
}

window.addEventListener('resize', resizeCanvas);


// Scroll Listener (Target tracking)
window.addEventListener('scroll', () => {
  if (!isLoaded) return;
  
  const scrollTop = window.scrollY || document.documentElement.scrollTop;
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  
  // Compute normalized target scroll fraction (0.0 to 1.0)
  targetScrollPercent = maxScroll > 0 ? scrollTop / maxScroll : 0;
  
  // Handle Apple-style Nav fade-out/fade-in based on scroll Y offset
  if (scrollTop > 50) {
    mainNav.classList.add('scrolled');
  } else {
    // Slowly fade out as user goes back to absolute top
    mainNav.classList.remove('scrolled');
  }
  
  // Hide scroll down indicator after scroll begins
  if (scrollTop > 80) {
    scrollIndicator.style.opacity = '0';
    scrollIndicator.style.pointerEvents = 'none';
  } else {
    scrollIndicator.style.opacity = '0.7';
    scrollIndicator.style.pointerEvents = 'auto';
  }
});


// System Logs mapping based on scroll thresholds
const systemLogs = [
  { t: 0.00, text: "PRISM STATE: MONOLITHIC_LOCKED" },
  { t: 0.08, text: "RIM_LIGHTING: ENGAGED [0x5FF2B]" },
  { t: 0.15, text: "ENGINEERING REVEAL: INITIATING DECOUPLING" },
  { t: 0.22, text: "WORKERS ACTIVE: COMPRESSING COGNITIVE NODES" },
  { t: 0.32, text: "BANDWIDTH COMPRESSION INDEX: 92.4%" },
  { t: 0.40, text: "SECURITY GATE: SHIFTING DIRECTORIES TO VOLATILE RAM" },
  { t: 0.50, text: "BIOMETRIC TTL LOOP ACTIVE: PURGING COGNITIVE TRACES" },
  { t: 0.60, text: "STORAGE BUFFER: SECURE VOLATILE GATEWAY STABLE" },
  { t: 0.65, text: "CURATION ACTIVE: SCANNING INGESTION TIER ARCHIVE" },
  { t: 0.73, text: "PIXEL_DISSOLVE: DISINTEGRATING DUPES & ACCIDENTAL DARK FRAMES" },
  { t: 0.85, text: "COALESCENCE SEQUENCE: ALIGNING REFRACTIVE EDGES" },
  { t: 0.92, text: "PRISM STATE: REASSEMBLED_ABSOLUTE" },
  { t: 0.97, text: "SYSTEM STATUS: SECURE LEGACY BUFFER GENERATED" }
];

function updateHUDLogs(percent) {
  const terminal = document.getElementById('hud-terminal');
  if (!terminal) return;
  
  // Extract all logs that have occurred up to current progress
  const activeLogs = [];
  systemLogs.forEach(log => {
    if (percent >= log.t) {
      activeLogs.push(log.text);
    }
  });
  
  // Take last 4 logs to show in console box
  const lastFourLogs = activeLogs.slice(-4);
  
  // Fill remaining space if logs are fewer than 4 (initial state)
  while (lastFourLogs.length < 4) {
    lastFourLogs.unshift("");
  }
  
  // Map logs to div output inside terminal overlay
  terminal.innerHTML = lastFourLogs
    .map((logText, idx) => {
      const isLast = idx === lastFourLogs.length - 1;
      const timeTag = logText ? `[+${(percent * 100).toFixed(0)}s] ` : '';
      const prefix = logText ? (logText.includes("STATE:") || logText.includes("STATUS:") ? "[SYS] " : "[LOG] ") : '';
      
      if (isLast && logText) {
        return `<div><span style="color:#ffffff; text-shadow: 0 0 5px rgba(0, 214, 255, 0.4);">${timeTag}${prefix}${logText}</span></div>`;
      }
      return `<div style="opacity: 0.5">${timeTag}${prefix}${logText}</div>`;
    })
    .join('');
}


// Fluctuating Telemetry Metrics
let lastMetricUpdate = 0;
function updateMetricsHUD(timestamp) {
  if (timestamp - lastMetricUpdate < 180) return; // limit metric updates to ~5 times a second
  lastMetricUpdate = timestamp;
  
  const ingestMetric = document.getElementById('hud-metric-ingest');
  const latencyMetric = document.getElementById('hud-metric-latency');
  const ramMetric = document.getElementById('hud-metric-ram');
  
  if (ingestMetric && latencyMetric && ramMetric) {
    // Fluctuations centered around base telemetry parameters
    const ingestFluct = (4.8 + (Math.random() * 0.4 - 0.2)).toFixed(2);
    const latencyFluct = (14.0 + (Math.random() * 1.6 - 0.8)).toFixed(1);
    const ramFluct = (16.4 + (Math.random() * 0.8 - 0.4)).toFixed(2);
    
    ingestMetric.innerText = `${ingestFluct} GB/s`;
    latencyMetric.innerText = `${latencyFluct}ms`;
    ramMetric.innerText = `${ramFluct} MB`;
  }
}


// State Label Updates based on Scroll Zones
function updateStateHUD(percent) {
  const label = document.getElementById('hud-module-state');
  const desc = document.getElementById('hud-module-desc');
  
  if (!label || !desc) return;
  
  if (percent < 0.15) {
    label.innerText = "STATE: ASSEMBLED_LOCK";
    desc.innerText = "MONOLITHIC REFRACTION ENGAGED";
  } else if (percent >= 0.15 && percent < 0.40) {
    label.innerText = "STATE: DISSOCIATION_PHASE";
    desc.innerText = "EDGE INGESTION ACTIVE";
  } else if (percent >= 0.40 && percent < 0.65) {
    label.innerText = "STATE: BIOMETRIC_ISOLATION";
    desc.innerText = "VOLATILE RAM GATEWAY ACTIVE";
  } else if (percent >= 0.65 && percent < 0.85) {
    label.innerText = "STATE: STOCHASTIC_CURATION";
    desc.innerText = "ALPHA-MASK DUST PIPELINE ACTIVE";
  } else {
    label.innerText = "STATE: REASSEMBLED_ABSOLUTE";
    desc.innerText = "3D GRID REFLECTION COALESCED";
  }
}


// Update Text Overlay Sections smoothly
function updateSections(percent) {
  sections.forEach(sec => {
    const start = parseFloat(sec.dataset.start);
    const end = parseFloat(sec.dataset.end);
    
    let opacity = 0;
    let translateY = 30; // vertical offset offset
    
    if (percent >= start && percent <= end) {
      const range = end - start;
      
      // Define entry and exit bounds (20% of section range is buffer)
      const buffer = range * 0.2;
      const fadeInEnd = start + buffer;
      const fadeOutStart = end - buffer;
      
      if (percent < fadeInEnd) {
        // Fade in phase
        const ratio = (percent - start) / buffer;
        opacity = ratio;
        translateY = 30 * (1 - ratio);
      } else if (percent > fadeOutStart) {
        // Fade out phase
        // Don't fade out the very last CTA section
        if (end >= 0.99) {
          opacity = 1;
          translateY = 0;
        } else {
          const ratio = (end - percent) / buffer;
          opacity = ratio;
          translateY = -30 * (1 - ratio);
        }
      } else {
        // Fully active phase
        opacity = 1;
        translateY = 0;
      }
      
      // Enable mouse events for clicking links/buttons
      sec.style.pointerEvents = 'auto';
    } else {
      sec.style.pointerEvents = 'none';
      if (percent < start) {
        opacity = 0;
        translateY = 30;
      } else {
        opacity = 0;
        translateY = -30;
      }
    }
    
    // Direct CSS injection for high-performance translation and fading
    sec.style.opacity = opacity;
    sec.style.transform = `translateY(${translateY}px)`;
  });
}


// --- Main requestAnimationFrame Loop (Heart of the scrollytelling engine) ---
function tick(timestamp) {
  if (isLoaded) {
    // Linearly interpolate currentScrollPercent towards targetScrollPercent
    currentScrollPercent += (targetScrollPercent - currentScrollPercent) * scrollEasing;
    
    // Handle small precision thresholds
    if (Math.abs(targetScrollPercent - currentScrollPercent) < 0.0001) {
      currentScrollPercent = targetScrollPercent;
    }
    
    // Draw current canvas frame
    const frameIndex = currentScrollPercent * (totalFrames - 1);
    drawFrame(frameIndex);
    
    // Update Text sections translations & opacities
    updateSections(currentScrollPercent);
    
    // Update state text
    updateStateHUD(currentScrollPercent);
    
    // Update live terminal logs
    updateHUDLogs(currentScrollPercent);
    
    // Update scroll progress bar visual indicator
    const scrollBar = document.getElementById('hud-scroll-progress-bar');
    if (scrollBar) {
      scrollBar.style.height = `${currentScrollPercent * 100}%`;
    }
    
    // Update Frame counts
    const frameCountText = document.getElementById('hud-frame-count');
    const depthPercentText = document.getElementById('hud-depth-percent');
    if (frameCountText && depthPercentText) {
      const currentFrameNum = Math.min(Math.max(1, Math.floor(frameIndex) + 1), totalFrames);
      frameCountText.innerText = `FRAME: ${pad(currentFrameNum, 3)} / 300`;
      depthPercentText.innerText = `DEPTH: ${(currentScrollPercent * 100).toFixed(2)}%`;
    }
    
    // Update random metric fluctuations
    updateMetricsHUD(timestamp);
  }
  
  // Recursively request next anim frame
  requestAnimationFrame(tick);
}

// Start preloading and ticker
preloadImages();
requestAnimationFrame(tick);


// --- Interactive Mobile Dropdown Menu ---
const mobileMenuBtn = document.getElementById('mobile-menu-btn');
const mobileNavMenu = document.getElementById('mobile-nav-menu');

if (mobileMenuBtn && mobileNavMenu) {
  mobileMenuBtn.addEventListener('click', () => {
    const isActive = mobileNavMenu.classList.toggle('active');
    
    // Transform mobile menu hamburger bars into an 'X'
    const spans = mobileMenuBtn.querySelectorAll('span');
    if (isActive) {
      spans[0].style.transform = 'translateY(5px) rotate(45deg)';
      spans[1].style.transform = 'translateY(-5px) rotate(-45deg)';
    } else {
      spans[0].style.transform = 'none';
      spans[1].style.transform = 'none';
    }
  });

  // Close mobile menu on links click
  const mobileLinks = mobileNavMenu.querySelectorAll('a');
  mobileLinks.forEach(link => {
    link.addEventListener('click', () => {
      mobileNavMenu.classList.remove('active');
      const spans = mobileMenuBtn.querySelectorAll('span');
      spans[0].style.transform = 'none';
      spans[1].style.transform = 'none';
    });
  });
}
