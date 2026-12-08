import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";

const DEFAULT_MUX_HLS =
  "https://stream.mux.com/Aa02T7oM1wH5Mk5EEVDYhbZ1ChcdhRsS2m1NYyx4Ua1g.m3u8";

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision highp float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_mouse;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), u.x),
      mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.04 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  vec2 spiralDir(vec2 dir, float phase) {
    float c = cos(phase);
    float s = sin(phase);
    return vec2(dir.x * c - dir.y * s, dir.x * s + dir.y * c);
  }

  vec3 starLayer(vec2 uv, float scale, float time, float seedOffset) {
    vec2 gv = fract(uv * scale) - 0.5;
    vec2 id = floor(uv * scale) + seedOffset;
    vec2 rnd = hash22(id);

    if (rnd.x < 0.80) return vec3(0.0);

    vec2 offset = (rnd - 0.5) * 0.76;
    float d = length(gv - offset);

    float size = mix(0.009, 0.028, fract(rnd.y * 17.3));
    float core = smoothstep(size, 0.0, d);
    float halo = smoothstep(size * 3.8, 0.0, d) * 0.22;

    float twinkle = 0.72 + 0.28 * sin(time * (0.9 + rnd.x * 2.0) + rnd.y * 6.2831);

    float warmFactor = smoothstep(0.76, 0.96, fract(rnd.x * 41.3 + rnd.y * 13.7));
    vec3 coolStar = vec3(0.90, 0.94, 1.0);
    vec3 warmStar = vec3(1.0, 0.54, 0.36);
    vec3 starCol = mix(coolStar, warmStar, warmFactor);

    return starCol * (core + halo) * twinkle;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / u_resolution.xy;
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);

    // Top-center vortex anchor behind the navbar center
    vec2 center = vec2(0.50 + (u_mouse.x - 0.5) * 0.015, 0.96 + (u_mouse.y - 0.5) * 0.012);
    vec2 d = uv - center;
    d.x *= aspect;

    // Slight tilt matching the original accretion funnel sweep
    float tilt = -0.14;
    float ct = cos(tilt);
    float st = sin(tilt);
    vec2 dt = vec2(d.x * ct - d.y * st, d.x * st + d.y * ct);

    // Elliptical funnel extending smoothly down the viewport
    vec2 p = vec2(dt.x * 0.74, dt.y * 1.75);
    float r = length(p);
    // Use normalized vector directly instead of atan() to avoid any x=0 driver seam
    vec2 dir = p / max(r, 0.0001);

    float t = u_time;

    // Exact spiral directions without atan() branch or precision discontinuity
    vec2 sc1 = spiralDir(dir, -2.6 * log(r + 0.14) - t * 0.14);
    vec2 sc2 = spiralDir(dir, -4.6 * log(r + 0.12) - t * 0.21);

    vec2 warp = vec2(
      fbm(p * 2.4 + vec2(t * 0.04, -t * 0.03)),
      fbm(p * 2.4 + vec2(5.2, 1.3) - t * 0.035)
    );

    float clouds = fbm(sc1 * (2.0 + r * 3.2) + warp * 1.30 + vec2(r * 4.0 - t * 0.06, 0.0));
    float dustWisp = fbm(sc2 * (3.2 + r * 5.2) + warp * 1.05 + vec2(r * 7.2 - t * 0.09, -r * 2.2));
    float fineStreaks = pow(1.0 - abs(2.0 * dustWisp - 1.0), 2.3);

    // Asymmetric funnel envelope: tighter on left, feathered sweep on right
    float rightSweep = smoothstep(-0.35, 0.85, dt.x);
    float funnelShape = exp(-pow((r - 0.48) * 2.2, 2.0)) * (0.65 + 0.55 * rightSweep)
                      + exp(-pow((r - 0.84) * 1.9, 2.0)) * (0.28 + 0.45 * rightSweep);

    // Tight cyan-white core behind the navbar center
    float coreGlow = exp(-r * 6.4);
    float innerHalo = exp(-r * 3.1);

    // Extend subtle vortex dust and ambient glow down across the full viewport
    float upperMask = smoothstep(0.06, 0.86, uv.y);

    vec3 deepBlack = vec3(0.010, 0.012, 0.016);
    vec3 darkSlate = vec3(0.055, 0.10, 0.165);
    vec3 coolSilver = vec3(0.42, 0.50, 0.60);
    vec3 cyanTint   = vec3(0.36, 0.70, 0.92);
    vec3 whiteCore  = vec3(0.82, 0.92, 1.00);

    vec3 col = deepBlack;

    // Subtle full-screen ambient cosmic mist for lower sections
    float ambientMist = fbm(uv * vec2(aspect * 1.8, 1.8) + vec2(t * 0.015, -t * 0.01));
    col += darkSlate * smoothstep(0.32, 0.85, ambientMist) * 0.30;

    // Fine swirling cosmic arcs (softer contrast behind hero eyebrow so text stays crisp)
    float cloudDensity = smoothstep(0.32, 0.78, clouds) * funnelShape * smoothstep(1.45, 0.10, r);
    col += darkSlate * cloudDensity * 0.68 * upperMask;
    col += coolSilver * pow(fineStreaks, 1.8) * (0.18 + funnelShape * 0.68) * smoothstep(1.38, 0.10, r) * upperMask;
    col += whiteCore * pow(fineStreaks, 3.8) * (0.08 + funnelShape * 0.36) * smoothstep(1.20, 0.08, r) * upperMask;

    // Deep dark void dust lanes cutting through the bright wisps
    float voidCut = smoothstep(0.36, 0.70, 1.0 - clouds) * funnelShape;
    col *= 1.0 - voidCut * 0.58 * upperMask;

    // Localized luminous cyan-white throat behind center navbar
    col += cyanTint * innerHalo * 0.32;
    col += cyanTint * coreGlow * 0.48;
    col += whiteCore * pow(coreGlow, 2.2) * 0.36;

    // Crisp multicolor pinpoint starfield across the entire viewport (all sections)
    vec2 starUv = (uv - 0.5) * vec2(aspect, 1.0) + 0.5;
    starUv += (u_mouse - 0.5) * 0.008;
    vec3 stars = vec3(0.0);
    stars += starLayer(starUv + vec2(t * 0.0010, 0.0), 11.0, t, 2.0) * 0.85;
    stars += starLayer(starUv - vec2(t * 0.0007, t * 0.0004), 19.0, t, 37.0) * 0.65;
    col += stars;

    // Gentle vignette at bottom without hiding stars/mist across lower sections
    float bottomFade = smoothstep(0.0, 0.32, uv.y);
    col = mix(vec3(0.010, 0.011, 0.015), col, bottomFade * 0.65 + 0.35);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface BackgroundVideoProps {
  className?: string;
  overlayClassName?: string;
  flipped?: boolean;
  showBottomFade?: boolean;
}

export function BackgroundVideo({
  className = "fixed inset-0 z-0",
  overlayClassName = "bg-black/20",
  flipped = false,
  showBottomFade = true,
}: BackgroundVideoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoPlaying, setVideoPlaying] = useState(false);

  const videoSrc =
    import.meta.env.VITE_BACKGROUND_VIDEO_URL?.trim() || DEFAULT_MUX_HLS;

  // WebGL cosmic vortex & starfield shader (serves as immediate visual & fallback if HLS stream fails)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5 };
    let animationFrameId = 0;

    const handleMouseMove = (e: MouseEvent) => {
      if (window.innerWidth > 0 && window.innerHeight > 0) {
        mouse.targetX = e.clientX / window.innerWidth;
        mouse.targetY = 1.0 - e.clientY / window.innerHeight;
      }
    };
    window.addEventListener("mousemove", handleMouseMove, { passive: true });

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });

    if (gl) {
      const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
      const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
      const program = vertexShader && fragmentShader ? gl.createProgram() : null;

      if (program && vertexShader && fragmentShader) {
        gl.attachShader(program, vertexShader);
        gl.attachShader(program, fragmentShader);
        gl.linkProgram(program);

        if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
          const buffer = gl.createBuffer();
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferData(
            gl.ARRAY_BUFFER,
            new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
            gl.STATIC_DRAW
          );

          const positionLoc = gl.getAttribLocation(program, "a_position");
          const resolutionLoc = gl.getUniformLocation(program, "u_resolution");
          const timeLoc = gl.getUniformLocation(program, "u_time");
          const mouseLoc = gl.getUniformLocation(program, "u_mouse");

          const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
            const width = canvas.parentElement?.clientWidth || window.innerWidth;
            const height = canvas.parentElement?.clientHeight || window.innerHeight;
            canvas.width = Math.floor(width * dpr);
            canvas.height = Math.floor(height * dpr);
            canvas.style.width = `${width}px`;
            canvas.style.height = `${height}px`;
            gl.viewport(0, 0, canvas.width, canvas.height);
          };

          resize();
          window.addEventListener("resize", resize);

          const startTime = performance.now();
          const render = (now: number) => {
            const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001;
            mouse.x += (mouse.targetX - mouse.x) * 0.04;
            mouse.y += (mouse.targetY - mouse.y) * 0.04;

            gl.useProgram(program);
            gl.enableVertexAttribArray(positionLoc);
            gl.vertexAttribPointer(positionLoc, 2, gl.FLOAT, false, 0, 0);
            gl.uniform2f(resolutionLoc, canvas.width, canvas.height);
            gl.uniform1f(timeLoc, elapsed);
            gl.uniform2f(mouseLoc, mouse.x, mouse.y);
            gl.drawArrays(gl.TRIANGLES, 0, 6);

            if (!prefersReducedMotion) {
              animationFrameId = requestAnimationFrame(render);
            }
          };

          animationFrameId = requestAnimationFrame(render);

          return () => {
            cancelAnimationFrame(animationFrameId);
            window.removeEventListener("resize", resize);
            window.removeEventListener("mousemove", handleMouseMove);
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
            gl.deleteShader(vertexShader);
            gl.deleteShader(fragmentShader);
          };
        }
        gl.deleteProgram(program);
      }
      if (vertexShader) gl.deleteShader(vertexShader);
      if (fragmentShader) gl.deleteShader(fragmentShader);
    }

    // Fallback Canvas 2D cosmic vortex + starfield if WebGL is unsupported
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return () => {
        window.removeEventListener("mousemove", handleMouseMove);
      };
    }

    let width = 0;
    let height = 0;
    let time = 0;

    const stars = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.78,
      r: 0.6 + Math.random() * 1.4,
      warm: Math.random() > 0.8,
      phase: Math.random() * Math.PI * 2,
    }));

    const resize2d = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.parentElement?.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize2d();
    window.addEventListener("resize", resize2d);

    const render2d = () => {
      if (!prefersReducedMotion) time += 0.012;

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#050508";
      ctx.fillRect(0, 0, width, height);

      ctx.globalCompositeOperation = "screen";
      const cx = width * 0.5;
      const cy = height * -0.02;
      const radius = Math.max(width, height) * 0.72;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, "rgba(150, 210, 245, 0.36)");
      grad.addColorStop(0.22, "rgba(62, 114, 168, 0.22)");
      grad.addColorStop(0.55, "rgba(20, 44, 80, 0.12)");
      grad.addColorStop(1, "rgba(5, 5, 8, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        const rx = width * (0.35 + i * 0.08);
        const ry = height * (0.22 + i * 0.06);
        const rot = Math.sin(time * 0.4 + i) * 0.06;
        ctx.ellipse(cx, cy, rx, ry, rot, 0.1, Math.PI - 0.1);
        ctx.strokeStyle = `rgba(137, 170, 204, ${0.07 - i * 0.009})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const alpha = 0.4 + 0.45 * Math.sin(time * 1.8 + s.phase);
        ctx.fillStyle = s.warm
          ? `rgba(255, 178, 135, ${alpha})`
          : `rgba(220, 236, 255, ${alpha})`;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReducedMotion) {
        animationFrameId = requestAnimationFrame(render2d);
      }
    };

    render2d();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resize2d);
      window.removeEventListener("mousemove", handleMouseMove);
    };
  }, []);

  // HLS / MP4 video setup (if stream returns 403 or errors, WebGL canvas remains visible)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc) return;

    let hls: Hls | null = null;
    const isHls = videoSrc.includes(".m3u8");

    const tryPlay = () => {
      video.play().catch(() => {
        setVideoPlaying(false);
      });
    };

    if (isHls && Hls.isSupported()) {
      hls = new Hls({
        capLevelToPlayerSize: true,
        maxBufferLength: 30,
      });
      hls.loadSource(videoSrc);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, tryPlay);
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setVideoPlaying(false);
          hls?.destroy();
        }
      });
    } else if (!isHls || video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = videoSrc;
      video.addEventListener("loadedmetadata", tryPlay);
    }

    return () => {
      video.removeEventListener("loadedmetadata", tryPlay);
      hls?.destroy();
    };
  }, [videoSrc]);

  return (
    <div
      className={`${className} pointer-events-none bg-background overflow-hidden ${
        flipped ? "scale-y-[-1]" : ""
      }`}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className={`absolute inset-0 w-full h-full transition-opacity duration-700 ${
          videoPlaying ? "opacity-0" : "opacity-100"
        }`}
      />
      <video
        ref={videoRef}
        className={`absolute top-1/2 left-1/2 min-w-full min-h-full object-cover -translate-x-1/2 -translate-y-1/2 transition-opacity duration-700 ${
          videoPlaying ? "opacity-95" : "opacity-0"
        }`}
        muted
        autoPlay
        loop
        playsInline
        onPlaying={() => setVideoPlaying(true)}
        onError={() => setVideoPlaying(false)}
      />
      <div className={`absolute inset-0 ${overlayClassName}`} />
      {showBottomFade && (
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background/40 to-transparent" />
      )}
      <div className="absolute inset-0 bg-[url('/noise.svg')] opacity-10 mix-blend-overlay pointer-events-none" />
    </div>
  );
}
