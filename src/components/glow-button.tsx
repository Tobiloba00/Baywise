"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";

/**
 * A pill of dark smoked glass with slow coloured lights moving inside it, a thick curved rim,
 * and a soft highlight that follows the cursor. WebGL2 draws the lights and the way the rim bends them;
 * browsers without WebGL2 get a CSS version of the same thing. No text or icon is built in: pass a label as children.
 */
export type GlowButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "color"> & {
  children?: ReactNode;
  /** Three light colours, as #rrggbb: the large one, the warm one, and the small bright one near the top. */
  colors?: [string, string, string];
  /** 1 is one slow pass across in about 7 seconds. */
  speed?: number;
  /** 0 to 1.5: how strong the halo outside the pill is. */
  glow?: number;
  width?: number;
  height?: number;
};

const DEFAULT_COLORS: [string, string, string] = ["#8B7CF0", "#E08A66", "#F6CCF2"];

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uTime; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform vec2 uMouse; uniform float uHover;
out vec4 o;
float sdPill(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 lights(vec2 p, float t, float asp){
  vec2 c1 = vec2(sin(t * 0.90) * asp * 0.75, cos(t * 0.70 + 1.0) * 0.30 - 0.10);
  vec2 c2 = vec2(cos(t * 0.62 + 2.0) * asp * 0.80, sin(t * 1.10 + 0.5) * 0.35 - 0.20);
  vec2 c3 = vec2(sin(t * 0.81 + 4.0) * asp * 0.55, 0.52 + cos(t * 0.53 + 1.3) * 0.16);
  float g1 = exp(-dot(p - c1, p - c1) * 1.05);
  float g2 = exp(-dot(p - c2, p - c2) * 1.25);
  float g3 = exp(-dot(p - c3, p - c3) * 3.2);
  return uC1 * g1 * 0.95 + uC2 * g2 * 0.85 + uC3 * g3 * 0.95;
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = (uv - 0.5) * vec2(asp, 1.0) * 2.0;
  vec2 b = vec2(asp, 1.0);
  float d = sdPill(p, b, 1.0);
  float px = 2.0 / uRes.y;
  float mask = 1.0 - smoothstep(-px, px, d);
  // Where the rim is, and which way it faces: light is gathered and bent there.
  vec2 e = vec2(0.01, 0.0);
  vec2 n = normalize(vec2(sdPill(p + e.xy, b, 1.0) - sdPill(p - e.xy, b, 1.0), sdPill(p + e.yx, b, 1.0) - sdPill(p - e.yx, b, 1.0)) + 1e-5);
  float edge = smoothstep(-0.38, 0.0, d);
  vec2 bent = p - n * edge * edge * 0.42;
  vec3 base = vec3(0.118, 0.098, 0.176);
  vec3 col = base + lights(bent, uTime, asp) * (1.0 + edge * 0.35);
  // Rim: brighter at the top, a thin bright line, and a dark band just inside so it reads as thick glass.
  float top = smoothstep(-0.2, 1.0, p.y);
  float rim = smoothstep(-0.07, 0.0, d) * (0.25 + 0.75 * top);
  float inner = smoothstep(-0.30, -0.06, d) * (1.0 - smoothstep(-0.06, 0.0, d));
  col = col * (1.0 - inner * 0.22) + vec3(1.0) * rim * 0.55;
  // The cursor's highlight.
  vec2 m = (uMouse * 2.0 - 1.0) * vec2(asp, 1.0);
  col += vec3(1.0, 0.95, 1.0) * exp(-dot(p - m, p - m) * 5.0) * uHover * 0.30;
  // Frosted grain.
  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.035;
  o = vec4(col * mask, mask);
}`;

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export function GlowButton({ children, colors = DEFAULT_COLORS, speed = 1, glow = 1, width, height = 78, className = "", style, onPointerMove, onPointerLeave, ...rest }: GlowButtonProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLButtonElement>(null);
  const mouse = useRef({ x: 0.5, y: 0.7, tx: 0.5, ty: 0.7, hover: 0, target: 0 });
  const [fallback, setFallback] = useState(false);
  const colorKey = colors.join(",");

  useEffect(() => {
    const el = canvas.current;
    const host = root.current;
    if (!el || !host) return;
    const gl = el.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) { setFallback(true); return; }

    const compile = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { setFallback(true); return; }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const [c1, c2, c3] = colorKey.split(",").map(rgb);
    gl.uniform3fv(u("uC1"), c1); gl.uniform3fv(u("uC2"), c2); gl.uniform3fv(u("uC3"), c3);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    let raf = 0;
    let start = performance.now();
    let clock = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(host.clientWidth * dpr));
      const h = Math.max(1, Math.round(host.clientHeight * dpr));
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u("uRes"), w, h);
    };
    const draw = (time: number) => {
      const m = mouse.current;
      m.x += (m.tx - m.x) * 0.12; m.y += (m.ty - m.y) * 0.12; m.hover += (m.target - m.hover) * 0.08;
      resize();
      gl.uniform1f(u("uTime"), time);
      gl.uniform2f(u("uMouse"), m.x, m.y);
      gl.uniform1f(u("uHover"), m.hover);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const frame = (now: number) => {
      // Speed is read from a data attribute so changing it needs no restart.
      const s = Number(host.dataset.speed || 1);
      clock += ((now - start) / 1000) * s * 0.9; start = now;
      draw(clock);
      raf = visible && !reduced.matches ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => { if (!raf) { start = performance.now(); raf = requestAnimationFrame(frame); } };

    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) kick(); }, { threshold: 0 });
    io.observe(host);
    const ro = new ResizeObserver(() => { if (!raf) draw(clock); });
    ro.observe(host);
    const onMotion = () => { if (reduced.matches) draw(clock); else kick(); };
    reduced.addEventListener("change", onMotion);
    const hold = () => { if (reduced.matches || !raf) draw(clock); };
    host.addEventListener("pointermove", hold);
    draw(1.3);
    kick();
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); reduced.removeEventListener("change", onMotion); host.removeEventListener("pointermove", hold); gl.deleteBuffer(buffer); gl.deleteProgram(program); };
  }, [colorKey]);

  const [a, b, c] = colors;
  const vars = { "--g1": a, "--g2": b, "--g3": c, "--glow": String(glow), height, ...(width ? { width } : { minWidth: Math.round(height * 2.8) }), ...style } as unknown as CSSProperties;

  return (
    <button
      ref={root}
      type="button"
      data-speed={speed}
      {...rest}
      className={`glow-button ${fallback ? "glow-fallback" : ""} ${className}`}
      style={vars}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mouse.current.tx = (e.clientX - r.left) / r.width;
        mouse.current.ty = 1 - (e.clientY - r.top) / r.height;
        mouse.current.target = 1;
        onPointerMove?.(e);
      }}
      onPointerLeave={(e) => { mouse.current.target = 0; onPointerLeave?.(e); }}
    >
      <span className="glow-clip" aria-hidden="true">
        <canvas ref={canvas} className="glow-canvas" />
      </span>
      <span className="glow-rim" aria-hidden="true" />
      <span className="glow-label">{children}</span>
    </button>
  );
}
