import * as THREE from "three";
import Lenis from "lenis";

import "./style.css";

const canvas = document.querySelector("canvas#canvas")!;
const lenis = new Lenis();
const textureLoader = new THREE.TextureLoader();

const renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

const geo = new THREE.PlaneGeometry(2, 2);
const mat1 = new THREE.ShaderMaterial({
  transparent: true,
  depthTest: false,
  uniforms: {
    uTexture: { value: null },
    uProgress: { value: 0.0 },
    uTime: { value: 0.0 },
    uAspect: { value: window.innerWidth / window.innerHeight },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uImageRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uTexture;
    uniform float uProgress;
    uniform float uTime;
    uniform float uAspect;
    uniform vec2 uRes;
    uniform vec2 uImageRes;

    varying vec2 vUv;

    vec2 hash(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(dot(hash(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
            dot(hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
        mix(dot(hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
            dot(hash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y
      );
    }

    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 1.0;
      for (int i = 0; i < 5; i++) {
        value += amplitude * noise(p * frequency);
        amplitude *= 0.5;
        frequency *= 2.0;
      }
      return value;
    }

    float getLuminance(vec3 color) {
      return dot(color, vec3(0.299, 0.587, 0.114));
    }

    float sobel(vec2 uv, vec2 texelSize) {
      float gx = 0.0;
      float gy = 0.0;

      // 3x3 kernel
      for (int i = -1; i <= 1; i++) {
        for (int j = -1; j <= 1; j++) {
          vec2 offset = vec2(float(i), float(j)) * texelSize;
          float lum = getLuminance(texture2D(uTexture, uv + offset).rgb);

          // sobelX kernel
          if (i == -1) gx -= lum * (j == 0 ? 2.0 : 1.0);
          if (i ==  1) gx += lum * (j == 0 ? 2.0 : 1.0);

          // sobelY kernel
          if (j == -1) gy -= lum * (i == 0 ? 2.0 : 1.0);
          if (j ==  1) gy += lum * (i == 0 ? 2.0 : 1.0);
        }
      }

      return clamp(sqrt(gx * gx + gy * gy), 0.0, 1.0);
    }

    vec2 getCoverUv(vec2 uv, vec2 screenRes, vec2 imageRes) {
      float screenAspect = screenRes.x / screenRes.y;
      float imageAspect = imageRes.x / imageRes.y;

      vec2 scale;
      if (screenAspect > imageAspect) {
        scale = vec2(1.0, imageAspect / screenAspect);
      } else {
        scale = vec2(screenAspect / imageAspect, 1.0);
      }

      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      vec2 uv = vUv;
      
      vec2 coverUv = getCoverUv(vUv, uRes, uImageRes);
      vec4 texColor = texture2D(uTexture, coverUv);

      float n = fbm(uv * 4.0 + uTime * 0.2) * 0.25;
      vec2 centered = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
      float dist = length(centered) + n;

      float mask = smoothstep(uProgress - 0.1, uProgress, dist);
      float glow = smoothstep(uProgress, uProgress + 0.1, dist);
      float activation = smoothstep(0.0, 0.05, uProgress);

      vec2 texelSize = 1.0 / uRes * 0.3;
      float edge = sobel(uv, texelSize);
      edge = pow(edge, 0.7);
      edge = clamp(edge, 0.0, 1.0);

      float edgeGlow = edge * (1.0 - mask) * activation * 3.0;
      float lum = getLuminance(texColor.rgb);
      float gray = smoothstep(0.0, 0.3, uProgress);
      vec3 coloredImage = mix(texColor.rgb, vec3(lum), gray);

      vec3 color = coloredImage;
      color += vec3(edgeGlow);

      float alpha = max(texColor.a * mask, glow * activation);

      gl_FragColor = vec4(color, alpha);
    }
  `,
});
const mesh1 = new THREE.Mesh(geo, mat1);
scene.add(mesh1);

const mat2 = new THREE.ShaderMaterial({
  transparent: true,
  depthTest: false,
  uniforms: {
    uTexture: { value: null },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uImageRes: { value: new THREE.Vector2(1, 1) },
    uProgress: { value: 0.0 },
    uTime: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uTexture;
    uniform vec2 uRes;
    uniform vec2 uImageRes;
    uniform float uProgress;
    uniform float uTime;

    varying vec2 vUv;

    vec2 getCoverUv(vec2 uv, vec2 screenRes, vec2 imageRes) {
      float screenAspect = screenRes.x / screenRes.y;
      float imageAspect = imageRes.x / imageRes.y;

      vec2 scale;
      if (screenAspect > imageAspect) {
        scale = vec2(1.0, imageAspect / screenAspect);
      } else {
        scale = vec2(screenAspect / imageAspect, 1.0);
      }

      return (uv - 0.5) * scale + 0.5;
    }

    vec2 hash(vec2 p) {
      p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
      return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(dot(hash(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
            dot(hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
        mix(dot(hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
            dot(hash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y
      );
    }

    float fbm(vec2 p) {
      float value = 0.0;
      float amplitude = 0.5;
      float frequency = 1.0;
      for (int i = 0; i < 5; i++) {
        value += amplitude * noise(p * frequency);
        amplitude *= 0.5;
        frequency *= 2.0;
      }
      return value;
    }

    float getLuminance(vec3 color) {
      return dot(color, vec3(0.299, 0.587, 0.114));
    }

    float sobel(sampler2D tex, vec2 uv, vec2 texelSize) {
      float gx = 0.0;
      float gy = 0.0;
      for (int i = -1; i <= 1; i++) {
        for (int j = -1; j <= 1; j++) {
          vec2 offset = vec2(float(i), float(j)) * texelSize;
          float lum = getLuminance(texture2D(tex, uv + offset).rgb);
          if (i == -1) gx -= lum * (j == 0 ? 2.0 : 1.0);
          if (i ==  1) gx += lum * (j == 0 ? 2.0 : 1.0);
          if (j == -1) gy -= lum * (i == 0 ? 2.0 : 1.0);
          if (j ==  1) gy += lum * (i == 0 ? 2.0 : 1.0);
        }
      }
      return clamp(sqrt(gx * gx + gy * gy), 0.0, 1.0);
    }

    void main() {
      vec2 uv = vUv;
      vec2 coverUv = getCoverUv(vUv, uRes, uImageRes);
      vec4 texColor = texture2D(uTexture, coverUv);
      
      float n = fbm(uv * 4.0 + uTime * 0.2) * 0.15;
      float dist = uv.y + n;

      float mask = smoothstep(uProgress - 0.05, uProgress + 0.05, dist);
      float activation = smoothstep(0.0, 0.05, uProgress);
      
      float glow = smoothstep(uProgress + 0.05, uProgress + 0.1, dist)
                  * smoothstep(uProgress - 0.05, uProgress, dist);

      vec2 texelSize = (1.0 / uRes) * 0.3;
      float edge = sobel(uTexture, coverUv, texelSize);
      edge = pow(edge, 0.7);
      edge = clamp(edge, 0.0, 1.0);
      float edgeGlow = edge * (1.0 - mask) * activation;

      float lum = getLuminance(texColor.rgb);
      float gray = smoothstep(0.0, 0.3, uProgress);
      vec3 color = mix(texColor.rgb, vec3(lum), gray);
      color += vec3(edgeGlow * activation);

      float alpha = max(mask, glow) * activation;
      float baseAlpha = 1.0 - activation;

      gl_FragColor = vec4(color, max(baseAlpha + mask * activation, glow * activation));
    }
  `,
});
const mesh2 = new THREE.Mesh(geo, mat2);
mesh2.position.z = -0.1;
scene.add(mesh2);

const mat3 = new THREE.ShaderMaterial({
  transparent: true,
  depthTest: false,
  uniforms: {
    uTexture: { value: null },
    uRes: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
    uImageRes: {
      value: new THREE.Vector2(window.innerWidth, window.innerHeight),
    },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D uTexture;
    uniform vec2 uRes;
    uniform vec2 uImageRes;

    varying vec2 vUv;

    vec2 getCoverUv(vec2 uv, vec2 screenRes, vec2 imageRes) {
      float screenAsp = screenRes.x / screenRes.y;
      float imageAsp = imageRes.x / imageRes.y;
      vec2 scale;
      if (screenAsp > imageAsp) {
        scale = vec2(1.0, imageAsp / screenAsp);
      } else {
        scale = vec2(screenAsp / imageAsp, 1.0);  
      }
      return (uv - 0.5) * scale + 0.5;
    }

    void main() {
      vec2 coverUv = getCoverUv(vUv, uRes, uImageRes);
      vec4 texColor = texture2D(uTexture, coverUv);
      gl_FragColor = texColor;
    }
  `,
});
const mesh3 = new THREE.Mesh(geo, mat3);
mesh3.position.z = -0.2;
scene.add(mesh3);

textureLoader.load("/images/01.jpg", (t) => {
  mat1.uniforms.uTexture.value = t;
  mat1.uniforms.uImageRes.value.set(t.image.width, t.image.height);
});

textureLoader.load("/images/02.jpg", (t) => {
  mat2.uniforms.uTexture.value = t;
  mat2.uniforms.uImageRes.value.set(t.image.width, t.image.height);
});

textureLoader.load("/images/03.jpg", (t) => {
  mat3.uniforms.uTexture.value = t;
  mat3.uniforms.uImageRes.value.set(t.image.width, t.image.height);
});

lenis.on("scroll", ({ progress }: { progress: number }) => {
  const firstHalf = Math.min(1.0, progress / 0.5);
  const secondHalf = Math.max(0.0, (progress - 0.5) / 0.5);

  const circle = Math.max(0.0, (firstHalf - 0.2) / 0.8);
  mat1.uniforms.uProgress.value = circle * 1.25;

  mat2.uniforms.uProgress.value = secondHalf * 1.25;
});

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  const res = new THREE.Vector2(window.innerWidth, window.innerHeight);
  mat1.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
  mat1.uniforms.uRes.value.copy(res);
  mat2.uniforms.uRes.value.copy(res);
  mat3.uniforms.uRes.value.copy(res);
});

const animate = (time: number) => {
  lenis.raf(time);

  const t = time * 0.001;
  mat1.uniforms.uTime.value = t;
  mat2.uniforms.uTime.value = t;

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
};

requestAnimationFrame(animate);
