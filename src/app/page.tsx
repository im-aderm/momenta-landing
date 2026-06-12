"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import MomentaCanvas from "@/components/MomentaCanvas";

// Safely register GSAP ScrollTrigger only on the client
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

export default function Home() {
  // Waitlist state
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);
  const [email, setEmail] = useState("");
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitlistError, setWaitlistError] = useState("");
  const [waitlistMessage, setWaitlistMessage] = useState("");
  
  // UI states
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
  // Use Case selector state
  const [activeUseCase, setActiveUseCase] = useState<"schools" | "planners" | "corporate">("schools");
  
  // Scrollytelling states
  const [scrollProgress, setScrollProgress] = useState(0);
  const activeSection = scrollProgress < 0.2 ? "overview" : scrollProgress < 0.45 ? "organizers" : scrollProgress < 0.7 ? "privacy" : "relive";
  const [fps, setFps] = useState(60);
  const [preloaderFinished, setPreloaderFinished] = useState(false);
  const [preloaderProgress, setPreloaderProgress] = useState(0);
  const [preloaderMessage, setPreloaderMessage] = useState("INITIALIZING COGNITIVE CORE...");

  // Element references
  const audioToggleRef = useRef<HTMLDivElement | null>(null);
  const mainNavRef = useRef<HTMLElement | null>(null);

  // Web Audio ambient drone nodes
  const audioCtxRef = useRef<AudioContext | null>(null);
  const droneOsc1Ref = useRef<OscillatorNode | null>(null);
  const droneOsc2Ref = useRef<OscillatorNode | null>(null);
  const filterNodeRef = useRef<BiquadFilterNode | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const isPlayingRef = useRef<boolean>(false);

  // Sound click synthesizer tone
  const playClickSfx = () => {
    const audioCtx = audioCtxRef.current;
    if (!audioCtx || audioCtx.state !== "running" || !isPlayingRef.current) return;
    try {
      const osc = audioCtx.createOscillator();
      const clickGain = audioCtx.createGain();
      osc.connect(clickGain);
      clickGain.connect(audioCtx.destination);

      osc.type = "sine";
      osc.frequency.setValueAtTime(160, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, audioCtx.currentTime + 0.35);
      
      clickGain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      clickGain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.35);

      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch (e) {
      console.warn("Could not play click sfx: ", e);
    }
  };

  // Sound Synthesizer Initialization (Volumetric drone ambient)
  const initAmbience = () => {
    try {
      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtxClass();
      audioCtxRef.current = audioCtx;

      const droneOsc1 = audioCtx.createOscillator();
      const droneOsc2 = audioCtx.createOscillator();
      const lfoOsc = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      const filterNode = audioCtx.createBiquadFilter();
      const gainNode = audioCtx.createGain();

      droneOsc1Ref.current = droneOsc1;
      droneOsc2Ref.current = droneOsc2;
      filterNodeRef.current = filterNode;
      gainNodeRef.current = gainNode;

      droneOsc1.type = "sawtooth";
      droneOsc1.frequency.setValueAtTime(55, audioCtx.currentTime); // Low A drone

      droneOsc2.type = "triangle";
      droneOsc2.frequency.setValueAtTime(110.2, audioCtx.currentTime); // Harmonic octave

      lfoOsc.type = "sine";
      lfoOsc.frequency.setValueAtTime(0.06, audioCtx.currentTime); // Ultra slow filter wave
      lfoGain.gain.setValueAtTime(140, audioCtx.currentTime);

      filterNode.type = "lowpass";
      filterNode.frequency.setValueAtTime(220, audioCtx.currentTime);
      filterNode.Q.setValueAtTime(4, audioCtx.currentTime);

      gainNode.gain.setValueAtTime(0, audioCtx.currentTime);

      droneOsc1.connect(filterNode);
      droneOsc2.connect(filterNode);
      lfoOsc.connect(lfoGain);
      lfoGain.connect(filterNode.frequency);
      filterNode.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      droneOsc1.start();
      droneOsc2.start();
      lfoOsc.start();
    } catch (e) {
      console.error("Web Audio API not supported or blocked: ", e);
    }
  };

  const handleAudioToggle = () => {
    if (!audioCtxRef.current) {
      initAmbience();
    }

    const audioCtx = audioCtxRef.current;
    const gainNode = gainNodeRef.current;
    const toggleBtn = audioToggleRef.current;

    if (!audioCtx || !gainNode || !toggleBtn) return;

    if (isPlayingRef.current) {
      gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 1.2);
      setTimeout(() => {
        if (!isPlayingRef.current && audioCtx.state === "running") {
          audioCtx.suspend();
        }
      }, 1200);
      toggleBtn.classList.remove("playing");
      isPlayingRef.current = false;
    } else {
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      gainNode.gain.setValueAtTime(gainNode.gain.value, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 1.5);
      toggleBtn.classList.add("playing");
      isPlayingRef.current = true;
      playClickSfx();
    }
  };

  // Waitlist form handler
  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim() === "") return;

    setWaitlistLoading(true);
    setWaitlistError("");
    setWaitlistMessage("");

    const formId = process.env.NEXT_PUBLIC_FORMSPREE_FORM_ID || "";

    if (!formId || formId === "YOUR_FORMSPREE_ID") {
      // Friendly local fallback until env variable is configured
      setWaitlistSubmitted(true);
      setWaitlistMessage("✓ Mock Success! To receive real emails, set NEXT_PUBLIC_FORMSPREE_FORM_ID in your .env.local file.");
      setEmail("");
      playClickSfx();
      setWaitlistLoading(false);
      return;
    }

    try {
      const res = await fetch(`https://formspree.io/f/${formId}`, {
        method: "POST",
        headers: {
          "Accept": "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (res.ok) {
        setWaitlistSubmitted(true);
        setWaitlistMessage("✓ Successfully joined the Momenta enterprise waitlist!");
        setEmail("");
        playClickSfx();
      } else {
        setWaitlistError(data.errors?.[0]?.message || "Something went wrong. Please try again.");
      }
    } catch (err) {
      console.error("Formspree submit error:", err);
      setWaitlistError("Connection error. Please check your network and try again.");
    } finally {
      setWaitlistLoading(false);
    }
  };


  // GSAP ScrollTrigger timeline configuration
  useEffect(() => {
    if (!preloaderFinished) return;

    // Pin scroll container and track scroll progress
    const scrollTriggerInstance = ScrollTrigger.create({
      trigger: "#scroll-container",
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        setScrollProgress(self.progress);
      }
    });

    // GSAP Scroll-linked HTML text transitions
    // Section 1 Fade Out
    const s1Tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#scroll-container",
        start: "0% top",
        end: "20% top",
        scrub: true,
      }
    });
    s1Tl.to("#section-text-1", { autoAlpha: 0, y: -100, duration: 1 });

    // Section 2 Fade In & Out
    const s2Tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#scroll-container",
        start: "20% top",
        end: "40% top",
        scrub: true,
      }
    });
    
    if (window.innerWidth > 992) {
      // Desktop: Parallel reveal
      s2Tl.fromTo("#section-2-left", { autoAlpha: 0, x: -100 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 0)
          .fromTo("#section-2-right", { autoAlpha: 0, x: 100, scale: 0.9 }, { autoAlpha: 1, x: 0, scale: 0.95, duration: 0.4 }, 0.05)
          .fromTo("#step-1", { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.2)
          .fromTo("#step-2", { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.4)
          .fromTo("#step-3", { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.3 }, 0.6)
          .to(["#section-2-left", "#section-2-right"], { autoAlpha: 0, y: -80, duration: 0.4, delay: 0.2 });
    } else {
      // Mobile/Tablet: Sequential reveal (one at a time)
      s2Tl.fromTo("#section-2-left", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0)
          .to("#section-2-left", { autoAlpha: 0, y: -50, duration: 0.4 }, 0.5)
          .fromTo("#section-2-right", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.6)
          .to("#section-2-right", { autoAlpha: 0, y: -50, duration: 0.4 }, 1.1);
    }

    // Section 3 Fade In & Out
    const s3Tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#scroll-container",
        start: "40% top",
        end: "60% top",
        scrub: true,
      }
    });

    if (window.innerWidth > 992) {
      // Desktop: Parallel reveal
      s3Tl.fromTo("#section-3-left", { autoAlpha: 0, x: -100 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 0)
          .fromTo("#section-3-right", { autoAlpha: 0, x: 100, scale: 0.9 }, { autoAlpha: 1, x: 0, scale: 0.95, duration: 0.4 }, 0.05)
          .to(["#section-3-left", "#section-3-right"], { autoAlpha: 0, y: -80, duration: 0.4, delay: 0.2 });
    } else {
      // Mobile/Tablet: Sequential reveal
      s3Tl.fromTo("#section-3-right", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0)
          .to("#section-3-right", { autoAlpha: 0, y: -50, duration: 0.4 }, 0.5)
          .fromTo("#section-3-left", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.6)
          .to("#section-3-left", { autoAlpha: 0, y: -50, duration: 0.4 }, 1.1);
    }

    // Section 4 Fade In
    const s4Tl = gsap.timeline({
      scrollTrigger: {
        trigger: "#scroll-container",
        start: "60% top",
        end: "80% top",
        scrub: true,
      }
    });

    if (window.innerWidth > 992) {
      // Desktop: Parallel reveal
      s4Tl.fromTo("#section-4-left", { autoAlpha: 0, x: -100 }, { autoAlpha: 1, x: 0, duration: 0.4 }, 0)
          .fromTo("#section-4-right", { autoAlpha: 0, x: 100, scale: 0.9 }, { autoAlpha: 1, x: 0, scale: 0.95, duration: 0.4 }, 0.05);
    } else {
      // Mobile/Tablet: Sequential reveal
      s4Tl.fromTo("#section-4-left", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0)
          .to("#section-4-left", { autoAlpha: 0, y: -50, duration: 0.4 }, 0.5)
          .fromTo("#section-4-right", { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: 0.4 }, 0.6);
    }

    // Fade-in navigation bar on load
    gsap.fromTo(
      "#main-nav",
      { opacity: 0, y: -20 },
      { opacity: 1, y: 0, duration: 1.2, delay: 0.4, ease: "power4.out" }
    );

    // Cinematic Hero Entrance Animation
    const heroTl = gsap.timeline({ delay: 0.8 });
    
    heroTl.fromTo("#hero-eyebrow", 
      { autoAlpha: 0, y: 20 }, 
      { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out" }
    )
    .set("#hero-headline", { autoAlpha: 1 })
    .fromTo(".hero-char", 
      { 
        autoAlpha: 0, 
        y: 100,
        rotateX: -90,
        filter: "blur(20px)"
      }, 
      { 
        autoAlpha: 1, 
        y: 0,
        rotateX: 0,
        filter: "blur(0px)",
        duration: 1.8, 
        stagger: {
          each: 0.1,
          from: "start",
          ease: "sine.inOut"
        },
        ease: "expo.out" 
      }, 
      "-=0.7"
    )
    .fromTo("#hero-subtitle", 
      { autoAlpha: 0, y: 20 }, 
      { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out" }, 
      "-=1"
    )
    .fromTo(".hero-cta-btn", 
      { autoAlpha: 0, y: 30 }, 
      { autoAlpha: 1, y: 0, duration: 0.8, stagger: 0.2, ease: "back.out(1.7)" }, 
      "-=0.6"
    )
    .fromTo("#hero-trust", 
      { autoAlpha: 0 }, 
      { autoAlpha: 0.6, duration: 1 }, 
      "-=0.4"
    )
    .fromTo("#hero-scroll-prompt", 
      { autoAlpha: 0, y: -20 }, 
      { autoAlpha: 0.4, y: 0, duration: 1.2, ease: "power2.out" }, 
      "-=0.2"
    );

    // Scroll header scrollbar listener
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const nav = mainNavRef.current;
      if (nav) {
        if (scrollTop > 50) {
          nav.classList.add("scrolled");
        } else {
          nav.classList.remove("scrolled");
        }
      }
    };
    window.addEventListener("scroll", handleScroll);

    return () => {
      scrollTriggerInstance.kill();
      ScrollTrigger.getAll().forEach(t => t.kill());
      window.removeEventListener("scroll", handleScroll);
    };
  }, [preloaderFinished]);

  return (
    <>
      {/* SVG/CSS Film Grain Overlay for Tactile Texture */}
      <div className="film-grain" />

      {/* Preloader Screen */}
      <div 
        className={`preloader ${preloaderFinished ? "opacity-0 pointer-events-none" : ""}`}
        style={{ transition: "opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1)" }}
      >
        <div className="preloader-content">
          <div className="logo-text font-sans tracking-[0.3em] font-light">M O M E N T A</div>
          <div className="preloader-bar-container">
            <div 
              className="preloader-bar" 
              style={{ width: `${preloaderProgress}%` }}
            />
          </div>
          <div className="preloader-status">{preloaderMessage}</div>
          <div className="preloader-percent">{preloaderProgress}%</div>
        </div>
      </div>

      {/* Ambient Audio Toggle */}
      <div
        className="audio-toggle"
        ref={audioToggleRef}
        title="Toggle Soundscape"
        onClick={handleAudioToggle}
      >
        <span className="audio-line" />
        <span className="audio-line" />
        <span className="audio-line" />
        <span className="audio-line" />
      </div>

      {/* Premium Glass Header Navigation */}
      <nav className="glass-nav" id="main-nav" ref={mainNavRef} style={{ opacity: 0 }}>
        <div className="nav-container">
          <a href="#" className="nav-logo font-serif tracking-[0.05em]" onClick={() => playClickSfx()}>
            Momenta
          </a>

          {/* Desktop Links */}
          <div className="nav-links hidden md:flex items-center gap-8">
            <a 
              href="#section-1" 
              className={`nav-link text-xs tracking-widest font-semibold transition-all duration-500 ${activeSection === "overview" ? "active text-cyan-400" : ""}`} 
              onClick={() => playClickSfx()}
            >
              Overview
            </a>
            <a 
              href="#section-2" 
              className={`nav-link text-xs tracking-widest font-semibold transition-all duration-500 ${activeSection === "organizers" ? "active text-cyan-400" : ""}`} 
              onClick={() => playClickSfx()}
            >
              For Organizers
            </a>
            <a 
              href="#section-3" 
              className={`nav-link text-xs tracking-widest font-semibold transition-all duration-500 ${activeSection === "privacy" ? "active text-cyan-400" : ""}`} 
              onClick={() => playClickSfx()}
            >
              Privacy & Security
            </a>
            <a 
              href="#section-4" 
              className={`nav-link text-xs tracking-widest font-semibold transition-all duration-500 ${activeSection === "relive" ? "active text-cyan-400" : ""}`} 
              onClick={() => playClickSfx()}
            >
              Relive
            </a>
          </div>

          <div className="nav-cta hidden md:flex">
            <a href="#section-4" className="btn btn-nav font-sans font-semibold text-xs tracking-wider" onClick={() => playClickSfx()}>
              Join Waitlist
            </a>
          </div>

          {/* Mobile Menu Button */}
          <button 
            className={`mobile-menu-btn md:hidden flex flex-col justify-center gap-1.5 z-[1001]`}
            onClick={() => {
              setMobileMenuOpen(!mobileMenuOpen);
              playClickSfx();
            }}
          >
            <span className={`w-6 h-[1.5px] bg-white transition-all duration-300 ${mobileMenuOpen ? "rotate-45 translate-y-[7.5px]" : ""}`} />
            <span className={`w-6 h-[1.5px] bg-white transition-all duration-300 ${mobileMenuOpen ? "opacity-0" : ""}`} />
            <span className={`w-6 h-[1.5px] bg-white transition-all duration-300 ${mobileMenuOpen ? "-rotate-45 -translate-y-[7.5px]" : ""}`} />
          </button>
        </div>

        {/* Mobile Navigation Menu Overlay */}
        <div className={`mobile-nav-menu flex md:hidden ${mobileMenuOpen ? "active" : ""}`}>
          <a 
            href="#section-1" 
            className={`mobile-nav-link text-lg tracking-widest font-semibold ${activeSection === "overview" ? "text-cyan-400" : ""}`} 
            onClick={() => {
              setMobileMenuOpen(false);
              playClickSfx();
            }}
          >
            Overview
          </a>
          <a 
            href="#section-2" 
            className={`mobile-nav-link text-lg tracking-widest font-semibold ${activeSection === "organizers" ? "text-cyan-400" : ""}`} 
            onClick={() => {
              setMobileMenuOpen(false);
              playClickSfx();
            }}
          >
            For Organizers
          </a>
          <a 
            href="#section-3" 
            className={`mobile-nav-link text-lg tracking-widest font-semibold ${activeSection === "privacy" ? "text-cyan-400" : ""}`} 
            onClick={() => {
              setMobileMenuOpen(false);
              playClickSfx();
            }}
          >
            Privacy & Security
          </a>
          <a 
            href="#section-4" 
            className={`mobile-nav-link text-lg tracking-widest font-semibold ${activeSection === "relive" ? "text-cyan-400" : ""}`} 
            onClick={() => {
              setMobileMenuOpen(false);
              playClickSfx();
            }}
          >
            Relive
          </a>
          <div className="mobile-nav-cta pt-4 border-t border-white/10 mt-2">
            <a 
              href="#section-4" 
              className="bg-gradient-to-r from-cyan-500 to-purple-600 text-white font-bold text-xs tracking-[0.2em] uppercase px-8 py-4 rounded-full inline-block text-center w-full"
              onClick={() => {
                setMobileMenuOpen(false);
                playClickSfx();
              }}
            >
              Join Waitlist
            </a>
          </div>
        </div>
      </nav>

      {/* Core Scrollytelling Container (500vh tall for exact 1vh per card spacing) */}
      <main className="relative w-full h-[500vh] bg-[#050505]" id="scroll-container">
        
        {/* Invisible anchor nodes for navigation scrolling */}
        <div id="section-1" className="absolute top-0 left-0 w-full h-screen pointer-events-none" />
        <div id="section-2" className="absolute top-[150vh] left-0 w-full h-screen pointer-events-none" />
        <div id="section-3" className="absolute top-[250vh] left-0 w-full h-screen pointer-events-none" />
        <div id="section-4" className="absolute top-[370vh] left-0 w-full h-screen pointer-events-none" />

        {/* Sticky Rendering Canvas and HUD Overlays */}
        <div className="sticky top-0 left-0 w-full h-screen overflow-hidden z-0 pointer-events-none">
          
          {/* Python-Generated Frame Player Layer */}
          <MomentaCanvas 
            scrollProgress={scrollProgress} 
            onFpsChange={(newFps) => setFps(newFps)} 
            onProgress={(progress) => {
              setPreloaderProgress(progress);
              const loadingMessages = [
                "Setting up event gallery...",
                "Preparing photo upload tables...",
                "Optimizing secure memory storage...",
                "Organizing guest perspective views...",
                "Launching Momenta page..."
              ];
              const msgIndex = Math.min(
                Math.floor(progress / (100 / loadingMessages.length)),
                loadingMessages.length - 1
              );
              setPreloaderMessage(loadingMessages[msgIndex]);
            }}
            onLoaded={() => {
              setTimeout(() => {
                setPreloaderFinished(true);
              }, 300);
            }}
          />

          {/* Deep black vignette overlay — sits directly on top of video frames */}
          <div className="frame-dark-overlay" />

          {/* Core Ambient Lighting Mesh Gradients */}
          <div className="atmosphere-overlay" />
          <div className="radial-glow-cyan" />
          <div className="radial-glow-orchid" />
          <div className="radial-glow-amber" />
          <div className="radial-glow-emerald" />
          <div className="radial-glow-rose" />
          <div className="radial-glow-warm" />
          <div className="radial-glow-purple" />

          {/* Technical Vector Grid HUD Overlays */}
          <div className="tech-grid" />
          <div className="tech-crosshair" />

          {/* Real-time Telemetry HUD Panel */}
          <div className="hud-telemetry w-full h-full select-none text-[rgba(255,255,255,0.8)] pointer-events-none font-mono">
            {/* Bottom Right: Rendering FPS & Engine Details */}
            <div className="hud-box hud-bottom-right">
              <span className="hud-label">HARDWARE ACCELERATION</span>
              <div className="text-right">
                <span className="text-2xl font-bold text-neutral-100">{fps}</span>
                <span className="text-xs text-neutral-400 font-medium ml-1">FPS</span>
              </div>
              <span className="hud-subvalue text-neutral-400">60 FPS LOCKED TARGET</span>
            </div>
          </div>

          {/* Sticky vertical HUD scrollbar progress line */}
          <div className="hud-scroll-bar">
            <div 
              className="hud-scroll-progress" 
              style={{ height: `${scrollProgress * 100}%` }}
            />
          </div>

          {/* Scrollable Floating HTML Typography Overlays (z-index 10) */}
          <div className="absolute inset-0 w-full h-full pointer-events-none z-10 overflow-hidden">
          
          {/* SECTION 1: HERO — Full-bleed cinematic, high-end editorial tech */}
          <section className="absolute inset-0 w-full h-full flex flex-col items-center justify-center px-6 pt-16 text-center">
            <div id="section-text-1" className="pointer-events-auto flex flex-col items-center gap-6 max-w-5xl">

              {/* Cinematic Eyebrow */}
              <div id="hero-eyebrow" className="flex flex-col items-center gap-3 opacity-0">
                <div className="h-px w-12 bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
                <span className="text-[10px] font-mono tracking-[0.5em] text-cyan-400 uppercase opacity-80">
                  Collective Memory Infrastructure
                </span>
              </div>

              {/* Main Headline with Split Aesthetic */}
              <div id="hero-headline" className="relative group cursor-default opacity-0">
                <h1 className="font-serif text-5xl md:text-8xl lg:text-[10rem] text-white tracking-tighter leading-[0.8] drop-shadow-2xl transition-transform duration-700 group-hover:scale-[1.02] flex overflow-hidden">
                  {"Momenta".split("").map((char, i) => (
                    <span key={i} className="hero-char inline-block">
                      {char}
                    </span>
                  ))}
                </h1>
                {/* Decorative underline */}
                <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 w-0 h-[2px] bg-gradient-to-r from-transparent via-purple-500 to-transparent transition-all duration-1000 group-hover:w-full opacity-50" />
              </div>

              {/* High-fidelity subtitle */}
              <div id="hero-subtitle" className="flex flex-col items-center gap-4 max-w-2xl opacity-0">
                <p className="text-base md:text-xl lg:text-2xl font-light font-sans text-neutral-200 tracking-wide leading-relaxed tagline-border">
                  Every perspective. One story. 
                  <span className="block mt-1 bg-gradient-to-r from-cyan-300 to-purple-400 bg-clip-text text-transparent font-medium">
                    Securely collected. Intelligently curated.
                  </span>
                </p>
                <div className="h-8 w-px bg-gradient-to-b from-purple-500/50 to-transparent" />
              </div>

              {/* Intuitive Action Zone */}
              <div className="flex flex-col items-center gap-4 mt-2">
                <div className="flex flex-col sm:flex-row gap-4">
                  <a
                    href="#section-4"
                    className="hero-cta-btn group relative inline-flex items-center justify-center px-10 py-4 font-bold text-white transition-all duration-300 opacity-0"
                    onClick={() => playClickSfx()}
                  >
                    <span className="absolute inset-0 w-full h-full rounded-full bg-gradient-to-br from-purple-600 to-cyan-500 blur-md opacity-40 group-hover:opacity-70 transition-opacity"></span>
                    <span className="absolute inset-0 w-full h-full rounded-full bg-gradient-to-br from-purple-600 to-cyan-500"></span>
                    <span className="relative flex items-center gap-2 text-xs tracking-widest uppercase">
                      Join the Waitlist
                      <svg className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </span>
                  </a>
                  
                  <a
                    href="#section-2"
                    className="hero-cta-btn inline-flex items-center justify-center gap-3 border border-white/10 bg-white/5 backdrop-blur-xl hover:bg-white/10 text-white/70 hover:text-white font-medium text-xs tracking-widest uppercase px-10 py-4 rounded-full transition-all duration-300 opacity-0"
                    onClick={() => playClickSfx()}
                  >
                    Experience
                  </a>
                </div>

                {/* Trust Signals */}
                <p id="hero-trust" className="text-[10px] font-mono text-neutral-400 tracking-[0.2em] uppercase opacity-0">
                  Zero Downloads • SOC2 Compliance • Real-time Sync
                </p>
              </div>

              {/* Scroll Prompt */}
              <div id="hero-scroll-prompt" className="absolute bottom-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-3 opacity-0 hover:opacity-100 transition-opacity duration-500">
                <span className="text-[9px] font-mono tracking-[0.4em] uppercase text-neutral-300">Scroll to Explore</span>
                <div className="w-[1px] h-12 bg-gradient-to-b from-cyan-400/50 to-transparent relative overflow-hidden">
                  <div className="absolute top-0 left-0 w-full h-full bg-white animate-[scrollLine_2s_infinite]" />
                </div>
              </div>

            </div>
          </section>

          {/* SECTION 2: THE MULTI-ANGLE EXPLOSION (20% – 40% Scroll) */}
          <section className="absolute inset-0 w-full h-full flex items-center justify-center px-6 md:px-12">
            <div className="max-w-6xl w-full flex flex-col md:flex-row gap-6 md:gap-8 items-stretch justify-center">
              
              {/* Left Card: Details & How It Works */}
              <div id="section-2-left" className="liquid-glass-card w-full md:w-3/5 p-8 md:p-10 pointer-events-auto opacity-0 text-left flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-2 border border-cyan-500/20 bg-cyan-950/10 px-3 py-1 rounded-full text-[10px] text-cyan-400 mb-4 font-mono">
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                    01 / HOST & PLANNERS PORTAL
                  </div>
                  <h2 className="font-sans font-bold text-2xl md:text-3xl lg:text-4xl text-neutral-100 tracking-tight leading-tight mb-4">
                    Professional control. Frictionless collection.
                  </h2>
                  <p className="text-neutral-300 text-xs md:text-sm leading-relaxed mb-6 font-sans">
                    No apps or logins required. Attendees simply scan the QR code to upload photos directly from their phone&apos;s native browser. Organizers get a powerful, real-time curation dashboard to filter, moderate, and compile high-resolution event folders.
                  </p>
                </div>

                {/* 3-Step Flow */}
                <div className="border-t border-neutral-800/80 pt-6 mt-auto relative">
                  <span className="text-[10px] text-neutral-400 uppercase tracking-widest font-semibold font-mono block mb-6">
                    How it works
                  </span>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 relative z-10">
                    <div id="step-1" className="flex gap-4 sm:flex-col sm:gap-3 opacity-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold shrink-0">1</div>
                      <div>
                        <h4 className="text-[11px] font-semibold text-neutral-200 mb-1 uppercase tracking-wider">Generate QR</h4>
                        <p className="text-[10px] text-neutral-400 leading-normal font-light">Place branded QRs on tables or displays.</p>
                      </div>
                    </div>
                    <div id="step-2" className="flex gap-4 sm:flex-col sm:gap-3 opacity-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold shrink-0">2</div>
                      <div>
                        <h4 className="text-[11px] font-semibold text-neutral-200 mb-1 uppercase tracking-wider">Snap & Send</h4>
                        <p className="text-[10px] text-neutral-400 leading-normal font-light">Guests scan to capture and upload instantly.</p>
                      </div>
                    </div>
                    <div id="step-3" className="flex gap-4 sm:flex-col sm:gap-3 opacity-0">
                      <div className="flex items-center justify-center w-8 h-8 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold shrink-0">3</div>
                      <div>
                        <h4 className="text-[11px] font-semibold text-neutral-200 mb-1 uppercase tracking-wider">Curation Dashboard</h4>
                        <p className="text-[10px] text-neutral-400 leading-normal font-light">Moderate, filter blurs, and cast live streams.</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Card: Live Venue Mirror Demo (Slightly shorter) */}
              <div id="section-2-right" className="liquid-glass-card-purple w-full md:w-2/5 p-6 pointer-events-auto opacity-0 text-left flex flex-col justify-between self-center md:h-auto min-h-[320px]">
                <div>
                  <div className="flex items-center justify-between mb-4 border-b border-neutral-800/50 pb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse" />
                      <span className="text-[9px] font-mono text-neutral-300 tracking-wider">PROJECTOR FEED: ACTIVE</span>
                    </div>
                    <div className="text-[9px] font-mono tracking-widest text-cyan-400/80 uppercase">
                      Live Venue Mirror
                    </div>
                  </div>

                  {/* Animated Mockup Image Stream */}
                  <div className="flex-grow flex flex-col gap-3 overflow-hidden relative max-h-[180px] pointer-events-none mb-4">
                    <div className="absolute inset-0 bg-gradient-to-b from-neutral-950/60 via-transparent to-neutral-950/60 pointer-events-none z-10" />
                    
                    {/* Photo row 1 */}
                    <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl p-2 animate-[slideUp_8s_linear_infinite]">
                      <div className="w-8 h-8 rounded bg-gradient-to-br from-amber-400 to-orange-600 shrink-0" />
                      <div className="text-left">
                        <div className="text-[10px] font-semibold text-neutral-200">Maria L. uploaded</div>
                        <div className="text-[9px] text-neutral-400">🌅 Golden Hour Ceremony</div>
                      </div>
                      <span className="ml-auto text-[8px] font-mono text-amber-400">Vivid</span>
                    </div>
                    
                    {/* Photo row 2 */}
                    <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl p-2 animate-[slideUp_8s_linear_infinite_2s]">
                      <div className="w-8 h-8 rounded bg-gradient-to-br from-emerald-400 to-teal-600 shrink-0" />
                      <div className="text-left">
                        <div className="text-[10px] font-semibold text-neutral-200">David K. uploaded</div>
                        <div className="text-[9px] text-neutral-400">🌿 Forest Path Wedding</div>
                      </div>
                      <span className="ml-auto text-[8px] font-mono text-emerald-400">Natural</span>
                    </div>

                    {/* Photo row 3 */}
                    <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-xl p-2 animate-[slideUp_8s_linear_infinite_4s]">
                      <div className="w-8 h-8 rounded bg-gradient-to-br from-rose-500 to-purple-700 shrink-0" />
                      <div className="text-left">
                        <div className="text-[10px] font-semibold text-neutral-200">Elena J. uploaded</div>
                        <div className="text-[9px] text-neutral-400">💃 High-Fashion Afterparty</div>
                      </div>
                      <span className="ml-auto text-[8px] font-mono text-rose-400">Cinematic</span>
                    </div>
                  </div>
                </div>

                <div className="border-t border-neutral-800/50 pt-3 flex items-center justify-between text-[9px] font-mono text-neutral-400">
                  <span>98 Uploads</span>
                  <span>100% Secure SSL</span>
                </div>
              </div>

            </div>
          </section>

          {/* SECTION 3: THE EPHEMERAL CONSTELLATION ENGINE (40% – 60% Scroll) */}
          <section className="absolute inset-0 w-full h-full flex items-center justify-center px-6 md:px-12">
            <div className="max-w-6xl w-full flex flex-col md:flex-row gap-6 md:gap-8 items-start justify-center">
              
              {/* Left Card: Security & Privacy Compliance (small, anchored top-left) */}
              <div id="section-3-left" className="liquid-glass-card-purple w-full md:w-2/5 p-6 pointer-events-auto opacity-0 text-left flex flex-col gap-4 self-start">
                <div>
                  <div className="text-[10px] font-mono tracking-widest text-purple-400/80 uppercase mb-3">
                    Governance & Trust
                  </div>
                  <h3 className="text-sm font-bold text-neutral-200 mb-4 font-sans">
                    Built for enterprise IT compliance.
                  </h3>
                  <ul className="flex flex-col gap-4">
                    <li className="flex gap-2 items-start">
                      <span className="text-purple-400 font-mono text-xs shrink-0 mt-0.5">01</span>
                      <div>
                        <h5 className="text-[11px] font-semibold text-neutral-200">SOC2 Ready Auditing</h5>
                        <p className="text-[10px] text-neutral-400 leading-normal font-light">Full traceability and audit logging for every single photo file and dashboard activity.</p>
                      </div>
                    </li>
                    <li className="flex gap-2 items-start">
                      <span className="text-purple-400 font-mono text-xs shrink-0 mt-0.5">02</span>
                      <div>
                        <h5 className="text-[11px] font-semibold text-neutral-200">Self-Destructing Uploads</h5>
                        <p className="text-[10px] text-neutral-400 leading-normal font-light">Configure events to auto-expire and completely purge all guest media from servers within 48 hours.</p>
                      </div>
                    </li>
                    <li className="flex gap-2 items-start">
                      <span className="text-purple-400 font-mono text-xs shrink-0 mt-0.5">03</span>
                      <div>
                        <h5 className="text-[11px] font-semibold text-neutral-200">Encrypted Security Tokens</h5>
                        <p className="text-[10px] text-neutral-400 leading-normal font-light">Prevents unauthorized hotlinking or crawling of private client galleries via secure temporary tokens.</p>
                      </div>
                    </li>
                  </ul>
                </div>

                <div className="border-t border-neutral-800/50 pt-3 flex items-center justify-between text-[9px] font-mono text-neutral-400">
                  <span>SSL & TLS 1.3 Encryption</span>
                  <span>GDPR Compliant</span>
                </div>
              </div>

              {/* Right Card: Use Case Tabs Matrix (large) */}
              <div id="section-3-right" className="liquid-glass-card w-full md:w-3/5 p-8 md:p-10 pointer-events-auto opacity-0 text-left flex flex-col justify-between">
                <div>
                  <div className="inline-flex items-center gap-2 border border-purple-500/20 bg-purple-950/10 px-3 py-1 rounded-full text-[10px] text-purple-400 mb-4 font-mono">
                    <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse" />
                    02 / AUDIENCE MATRIX
                  </div>
                  <h2 className="font-sans font-bold text-2xl md:text-3xl lg:text-4xl text-neutral-100 tracking-tight leading-tight mb-4">
                    Tailored solutions for every event.
                  </h2>
                  <p className="text-neutral-300 text-xs md:text-sm leading-relaxed mb-6 font-sans font-light">
                    Momenta bridges the gap between organizers and attendees, whether it&apos;s academic graduations, client weddings, or high-security corporate forums.
                  </p>

                  {/* Dynamic Tabs */}
                  <div className="flex gap-2 mb-6 border-b border-neutral-800/80 pb-3 overflow-x-auto">
                    <button
                      onClick={() => setActiveUseCase("schools")}
                      className={`text-xs font-mono font-semibold px-4 py-2 rounded-lg transition-all shrink-0 ${
                        activeUseCase === "schools"
                          ? "bg-purple-500/20 border border-purple-500/40 text-purple-300"
                          : "text-neutral-400 hover:text-neutral-300"
                      }`}
                    >
                      Schools & Universities
                    </button>
                    <button
                      onClick={() => setActiveUseCase("planners")}
                      className={`text-xs font-mono font-semibold px-4 py-2 rounded-lg transition-all shrink-0 ${
                        activeUseCase === "planners"
                          ? "bg-purple-500/20 border border-purple-500/40 text-purple-300"
                          : "text-neutral-400 hover:text-neutral-300"
                      }`}
                    >
                      Event Planners
                    </button>
                    <button
                      onClick={() => setActiveUseCase("corporate")}
                      className={`text-xs font-mono font-semibold px-4 py-2 rounded-lg transition-all shrink-0 ${
                        activeUseCase === "corporate"
                          ? "bg-purple-500/20 border border-purple-500/40 text-purple-300"
                          : "text-neutral-400 hover:text-neutral-300"
                      }`}
                    >
                      Corporate Conferences
                    </button>
                  </div>

                  {/* Tab Contents */}
                  <div className="min-h-[110px] transition-all duration-300">
                    {activeUseCase === "schools" && (
                      <div className="animate-[fadeIn_0.4s_ease-out]">
                        <h4 className="text-xs font-semibold text-neutral-200 mb-2 font-mono text-purple-400">✓ Safe, Private Academic Albums</h4>
                        <p className="text-[11px] md:text-xs text-neutral-300 leading-relaxed font-sans font-light">
                          GDPR & FERPA compliant photo management. Keep graduation galleries secure, verify student uploading credentials, filter out sensitive documents, and distribute graduation ceremony photos to students safely.
                        </p>
                      </div>
                    )}
                    {activeUseCase === "planners" && (
                      <div className="animate-[fadeIn_0.4s_ease-out]">
                        <h4 className="text-xs font-semibold text-neutral-200 mb-2 font-mono text-purple-400">✓ High-Res White-Label Galleries</h4>
                        <p className="text-[11px] md:text-xs text-neutral-300 leading-relaxed font-sans font-light">
                          Add custom wedding or festival branding, export high-resolution original RAW files, offer slide casting, and sell customized albums directly to organizers or guests.
                        </p>
                      </div>
                    )}
                    {activeUseCase === "corporate" && (
                      <div className="animate-[fadeIn_0.4s_ease-out]">
                        <h4 className="text-xs font-semibold text-neutral-200 mb-2 font-mono text-purple-400">✓ Secure Corporate Network Integration</h4>
                        <p className="text-[11px] md:text-xs text-neutral-300 leading-relaxed font-sans font-light">
                          Enforce domain authentication, add corporate logo overlays and sponsor watermarks to attendee-uploaded photos, block non-compliant content, and track dashboard interaction metrics.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </section>

          {/* SECTION 4: THE COLLECTIVE MOSAIC MONUMENT (60% – 80% Scroll) */}
          <section className="absolute inset-0 w-full h-full flex items-center justify-center px-6">
            <div className="max-w-6xl w-full flex flex-col md:flex-row gap-6 md:gap-8 items-stretch justify-center">
              
              {/* Left Card: Waitlist Call-to-action */}
              <div id="section-4-left" className="liquid-glass-card w-full md:w-3/5 p-8 md:p-10 pointer-events-auto opacity-0 text-left flex flex-col justify-between">
                <div>
                  <span className="text-xs font-mono tracking-[0.25em] text-cyan-400 uppercase mb-4 block">
                    03 / DELIVER THE VALUE
                  </span>
                  <h2 className="font-sans font-bold text-2xl md:text-3xl lg:text-4xl text-neutral-100 tracking-tight leading-tight mb-4">
                    Deliver beautiful, curated event galleries.
                  </h2>
                  <p className="text-neutral-300 text-xs md:text-sm leading-relaxed mb-6 font-sans font-light">
                    Organize, brand, and distribute collective event galleries instantly. Join our waitlist to bring Momenta to your next wedding, graduation, conference, or organization event.
                  </p>
                </div>

                {/* Waitlist Call-To-Action Form */}
                <div className="w-full mt-auto">
                  {!waitlistSubmitted ? (
                    <div className="flex flex-col gap-3">
                      <form onSubmit={handleWaitlistSubmit} className="flex flex-col sm:flex-row gap-2 border border-neutral-800/80 bg-black/50 p-2 rounded-2xl sm:rounded-full">
                        <input
                          type="email"
                          placeholder="Enter your school or company email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          disabled={waitlistLoading}
                          className="bg-transparent text-neutral-200 text-sm px-5 py-3 focus:outline-none flex-grow disabled:opacity-50"
                        />
                        <button 
                          type="submit" 
                          disabled={waitlistLoading}
                          className="bg-gradient-to-r from-cyan-500 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-semibold text-xs px-8 py-3.5 rounded-xl sm:rounded-full transition-all duration-300 shadow-lg shadow-cyan-500/10 disabled:opacity-50 shrink-0"
                          onClick={() => playClickSfx()}
                        >
                          {waitlistLoading ? "Joining..." : "Join Waitlist"}
                        </button>
                      </form>
                      {waitlistError && (
                        <div className="text-red-400 text-xs text-left px-4">
                          ⚠ {waitlistError}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="text-cyan-400 text-sm font-semibold border border-cyan-500/20 bg-cyan-950/10 px-6 py-4 rounded-2xl shadow-xl">
                      {waitlistMessage}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Card: FAQ Accordion (Slightly shorter) */}
              <div id="section-4-right" className="liquid-glass-card-purple w-full md:w-2/5 p-6 pointer-events-auto opacity-0 text-left flex flex-col justify-between self-center md:h-auto min-h-[300px]">
                <div>
                  <span className="text-[10px] font-mono tracking-widest text-cyan-400/80 uppercase mb-4 block">
                    Frequently Asked Questions
                  </span>
                  
                  <div className="flex flex-col gap-3 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                    <details className="faq-item group border-b border-neutral-800/60 pb-3" open>
                      <summary className="flex justify-between items-center text-xs font-semibold text-neutral-200 cursor-pointer list-none select-none focus:outline-none">
                        <span>Do guests need to download an app?</span>
                        <span className="text-cyan-400 transition-transform duration-300 group-open:rotate-45">+</span>
                      </summary>
                      <p className="text-[10px] text-neutral-400 leading-relaxed mt-2 pl-1 font-light">
                        No. Attendees simply scan the QR code to open their phone&apos;s native browser app and upload photos instantly.
                      </p>
                    </details>

                    <details className="faq-item group border-b border-neutral-800/60 pb-3">
                      <summary className="flex justify-between items-center text-xs font-semibold text-neutral-200 cursor-pointer list-none select-none focus:outline-none">
                        <span>Who owns the event photos?</span>
                        <span className="text-cyan-400 transition-transform duration-300 group-open:rotate-45">+</span>
                      </summary>
                      <p className="text-[10px] text-neutral-400 leading-relaxed mt-2 pl-1 font-light">
                        You do. As the event host, you have full ownership, moderation rights, and high-resolution access to all content.
                      </p>
                    </details>

                    <details className="faq-item group border-b border-neutral-800/60 pb-3">
                      <summary className="flex justify-between items-center text-xs font-semibold text-neutral-200 cursor-pointer list-none select-none focus:outline-none">
                        <span>How is moderation enforced?</span>
                        <span className="text-cyan-400 transition-transform duration-300 group-open:rotate-45">+</span>
                      </summary>
                      <p className="text-[10px] text-neutral-400 leading-relaxed mt-2 pl-1 font-light">
                        Our dashboard offers manual and automated content screening. No photo is displayed on live screens or shared without admin approval.
                      </p>
                    </details>

                    <details className="faq-item group border-b border-neutral-800/60 pb-3">
                      <summary className="flex justify-between items-center text-xs font-semibold text-neutral-200 cursor-pointer list-none select-none focus:outline-none">
                        <span>Is there support for offline?</span>
                        <span className="text-cyan-400 transition-transform duration-300 group-open:rotate-45">+</span>
                      </summary>
                      <p className="text-[10px] text-neutral-400 leading-relaxed mt-2 pl-1 font-light">
                        Yes. Photos captured offline are queued securely in the browser&apos;s cache and uploaded automatically once cellular service is restored.
                      </p>
                    </details>
                  </div>
                </div>

                <div className="border-t border-neutral-800/50 pt-3 mt-4 flex items-center justify-between text-[9px] font-mono text-neutral-400">
                  <span>Help Desk Support</span>
                  <span>24/7 Monitoring</span>
                </div>
              </div>

            </div>
          </section>
        </div>
      </div>
    </main>

      {/* Bottom Footer Details */}
      <footer className="glass-footer" id="main-footer" style={{ position: "relative", zIndex: 10 }}>
        <div className="footer-container">
          <div className="footer-col brand">
            <span className="footer-logo font-serif">Momenta</span>
            <p className="footer-tagline">A beautiful, shared photo album for your weddings, parties, and events.</p>
          </div>
          <div className="footer-col links">
            <span className="col-title font-mono">Platform</span>
            <a href="#section-1" onClick={() => playClickSfx()}>Overview</a>
            <a href="#section-2" onClick={() => playClickSfx()}>Smart Filtering</a>
            <a href="#section-3" onClick={() => playClickSfx()}>Photo Matching</a>
          </div>
          <div className="footer-col links">
            <span className="col-title font-mono">Governance</span>
            <a href="#section-3" onClick={() => playClickSfx()}>Privacy Policy</a>
            <a href="#section-3" onClick={() => playClickSfx()}>Security Standards</a>
            <a href="#section-3" onClick={() => playClickSfx()}>Data Protection</a>
          </div>
          <div className="footer-col links">
            <span className="col-title font-mono">Enterprise</span>
            <a href="#" onClick={() => playClickSfx()}>Pricing Plans</a>
            <a href="#" onClick={() => playClickSfx()}>Integrations</a>
            <a href="#section-4" onClick={() => playClickSfx()}>Contact Sales</a>
          </div>
        </div>
        <div className="footer-bottom">
          <p>&copy; 2026 Momenta Technologies, Inc. All rights reserved.</p>
          <div className="footer-bottom-links">
            <a href="#section-3" onClick={() => playClickSfx()}>Terms of Service</a>
            <a href="#section-3" onClick={() => playClickSfx()}>Privacy Policy</a>
          </div>
        </div>
      </footer>
    </>
  );
}
