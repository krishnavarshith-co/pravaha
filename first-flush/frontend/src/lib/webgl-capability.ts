"use client";

export interface WebGLCapability {
  supported: boolean;
  isSoftware: boolean;
}

let cachedCapability: WebGLCapability | null = null;

/**
 * Probes WebGL availability and renderer type once per browser session, immediately
 * releasing the temporary context so active scenes do not leak or exceed WebGL limits.
 */
export function getWebGLCapability(): WebGLCapability {
  if (typeof document === "undefined") {
    return { supported: true, isSoftware: false };
  }
  if (cachedCapability !== null) {
    return cachedCapability;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl =
      (canvas.getContext("webgl2") as WebGL2RenderingContext | null) ||
      (canvas.getContext("webgl") as WebGLRenderingContext | null) ||
      (canvas.getContext("experimental-webgl") as WebGLRenderingContext | null);
    if (!gl) {
      cachedCapability = { supported: false, isSoftware: false };
      return cachedCapability;
    }
    let renderer = String(gl.getParameter(gl.RENDERER) || "");
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      renderer += " " + String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "");
    }
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    const isSoftware =
      /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render|software/i.test(
        renderer,
      );
    cachedCapability = { supported: true, isSoftware };
    return cachedCapability;
  } catch {
    cachedCapability = { supported: false, isSoftware: false };
    return cachedCapability;
  }
}

export function resetWebGLCapabilityCacheForTests(): void {
  cachedCapability = null;
}
