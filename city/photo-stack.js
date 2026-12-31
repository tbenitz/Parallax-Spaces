'use strict';
// Realistic photo-stack interiors.
//
// This path samples high-resolution photographic depth layers on a flat
// window quad (2 triangles). It does not rasterize furniture meshes.
//
// Expected asset format for a close room:
//   art/photos/{id}/layers.webp   — vertical strip of N depth-ordered RGBA slices
//   or art/photos/{id}/front.jpg + depth.png (simpler single-view + parallax)
//
// Layers are near-to-far. Alpha is occupancy at that depth plane.
// Sampling walks a view ray and takes the first opaque hit.
//
// High resolution is required. 1280×720 mesh fields produce cutouts;
// photographic plates at 2K+ are the target for realistic windows.

const PhotoStack = (() => {
  const vertexShader = `
    uniform vec2 span;
    varying vec3 p, eye;
    void main() {
      vec4 pt = modelViewMatrix * vec4(position, 1.0);
      vec3 delta = cameraPosition - modelMatrix[3].xyz;
      eye = vec3(dot(delta, normalize(modelMatrix[0].xyz)),
                 dot(delta, normalize(modelMatrix[1].xyz)),
                 dot(delta, normalize(modelMatrix[2].xyz)));
      p = vec3((uv - 0.5) * span, 0.0);
      gl_Position = projectionMatrix * pt;
    }
  `;

  // Simple multi-plane parallax for photographic plates.
  // Each layer is a full-resolution photo with alpha occupancy.
  // Near layers shift more under view angle.
  const fragmentShader = `
    precision highp float;
    uniform sampler2D layers;
    uniform float layerCount;
    uniform vec2 span, layerSize;
    uniform float lum;
    varying vec3 p, eye;

    void main() {
      vec3 ray = normalize(p - eye);
      vec2 base = p.xy / span + 0.5;
      vec2 slope = ray.xy / max(-ray.z, 0.001);
      vec2 offset = slope / sqrt(1.0 + dot(slope, slope));

      vec3 color = vec3(0.0);
      float remaining = 1.0;

      for (float i = 0.0; i < 8.0; i++) {
        if (i >= layerCount) break;
        float depthT = (i + 0.5) / layerCount;
        vec2 uv = base + offset * (0.08 * (1.0 - depthT));
        uv = clamp(uv, 0.0, 1.0);
        vec2 layerUV = vec2(uv.x, (i + uv.y) / layerCount);
        vec4 sample = texture2D(layers, layerUV);
        float a = sample.a * remaining;
        color += sample.rgb * a;
        remaining *= (1.0 - sample.a);
        if (remaining < 0.02) break;
      }

      if (remaining > 0.95) discard;
      color *= lum;
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function makePane(spanX, spanY) {
    const geo = new THREE.PlaneGeometry(1, 1);
    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        layers: { value: null },
        layerCount: { value: 4 },
        layerSize: { value: new THREE.Vector2(1, 1) },
        span: { value: new THREE.Vector2(spanX, spanY) },
        lum: { value: 1 }
      },
      transparent: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.set(spanX, spanY, 1);
    return mesh;
  }

  function loadLayers(url) {
    return new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.load(url, tex => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.generateMipmaps = false;
        resolve(tex);
      }, undefined, reject);
    });
  }

  return { makePane, loadLayers };
})();
