// Decides whether the WebGL explorer runs at all, and how hard it works.
// Everything here is read once and cached: the answers don't change while the
// page is open, and creating throwaway GL contexts is not free.

let probe;

function inspect() {
  if (probe) return probe;
  probe = { ok: false, renderer: "" };
  if (typeof document === "undefined") return probe;
  try {
    const canvas = document.createElement("canvas");
    // A software rasteriser would run the shaders on the CPU. Those machines
    // get the plain image version instead, which is far smoother for them.
    const gl = canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    if (gl) {
      probe.ok = true;
      const info = gl.getExtension("WEBGL_debug_renderer_info");
      probe.renderer = String(
        (info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || ""
      );
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  } catch {
    probe.ok = false;
  }
  if (/swiftshader|llvmpipe|softpipe|software/i.test(probe.renderer)) probe.ok = false;
  return probe;
}

export function supportsWebGL() {
  return inspect().ok;
}

let cached;

// Three tiers. Each one trades resolution for frame rate; none of them changes
// what the visitor can do.
export function getQuality() {
  if (cached) return cached;

  const { renderer } = inspect();
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const touch = window.matchMedia("(pointer: coarse)").matches;
  const phone = touch && Math.min(window.screen.width, window.screen.height) < 820;
  const saveData = Boolean(navigator.connection?.saveData);
  const oldGpu = /mali-4|mali-t|adreno \(tm\) [2-5]\d\d|powervr sgx|intel\(r\) hd graphics [2-5]\d{3}|gma/i.test(renderer);

  let tier = "high";
  if (phone || touch || cores <= 4 || memory <= 4) tier = "mid";
  if (saveData || oldGpu || cores <= 2 || memory <= 2 || (phone && (cores <= 4 || memory <= 3))) tier = "low";

  const device = window.devicePixelRatio || 1;
  const settings = {
    high: { dpr: Math.min(device, 2), minDpr: 1, textures: "hi", caustics: 4, parallax: true, idleFps: 60, roomWidth: 2688 },
    mid: { dpr: Math.min(device, 1.5), minDpr: 1, textures: phone ? "lo" : "hi", caustics: 3, parallax: true, idleFps: 60, roomWidth: 2048 },
    low: { dpr: 1, minDpr: 0.75, textures: "lo", caustics: 2, parallax: false, idleFps: 30, roomWidth: 1792 },
  }[tier];

  cached = {
    tier,
    ...settings,
    touch,
    reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  };
  return cached;
}
