/* Marble Lava — 实时熔岩大理石背景（WebGL1 单文件，零依赖）
 * 用法：<canvas class="bg-orb"></canvas><script src="marble-lava.js" defer></script>
 * 配色：默认「贝壳白蓝」，可用 window.MarbleLava.setPalette({light,mid,dark}) 切换。
 */
(function () {
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var FRAG_SRC = `#version 100
precision highp float;
precision highp int;

// Render an RGBA8 transparent surface with premultiplied alpha.

// 24 consecutive floats (96 bytes) shared with the uniform array:
// uOrb[0]=size/time, uOrb[1]=mode, uOrb[2].y=theme, uOrb[2].z=minDim,
// uOrb[3]=light, uOrb[4]=mid, uOrb[5]=dark.
uniform vec4 uOrb[6];

vec3 mod289(vec3 x) { return x - floor(x / 289.0) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x / 289.0) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g, l.zxy);
    vec3 i2 = max(g, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
        i.z + vec4(0.0, i1.z, i2.z, 1.0))
        + i.y + vec4(0.0, i1.y, i2.y, 1.0))
        + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    vec3 ns = 0.142857142857 * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(
        dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(
        dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m *= m;
    return 42.0 * dot(m * m, vec4(
        dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}

float fluidFbm(vec3 p) { return 0.6 * snoise(p); }

float fluidNoise(vec2 uv, float t) {
    float n1 = fluidFbm(vec3(uv * 0.6, t * 0.06));
    float n2 = fluidFbm(vec3(uv * 0.6 + 5.2, t * 0.06 + 1.3));
    vec2 warp1 = vec2(n1, n2) * 0.6;
    float n3 = fluidFbm(vec3((uv + warp1) * 0.7 + 1.7, t * 0.05 + 3.1));
    float n4 = fluidFbm(vec3((uv + warp1) * 0.7 + 9.2, t * 0.05 + 5.7));
    vec2 warp2 = vec2(n3, n4) * 0.5;
    return fluidFbm(vec3((uv + warp1 + warp2) * 0.5, t * 0.04));
}

// 霓虹流纹：返回 0..1 的熔岩脉动值（比 fluidNoise 便宜，够用）
float lavaVein(vec2 uv, float t) {
    float n1 = snoise(vec3(uv * 0.9, t * 0.07));
    float n2 = snoise(vec3(uv * 1.7 + 4.3, t * 0.09));
    return clamp(n1 * 0.6 + n2 * 0.4 + 0.5, 0.0, 1.0);
}

vec2 curlish(vec2 uv, float t) {
    float eps = 0.02;
    float n = snoise(vec3(uv * 0.8, t));
    float nx = snoise(vec3((uv + vec2(eps, 0.0)) * 0.8, t));
    float ny = snoise(vec3((uv + vec2(0.0, eps)) * 0.8, t));
    return vec2(-(ny - n) / eps, (nx - n) / eps) * 0.003;
}

vec3 fluidInterior(vec2 q) {
    float t = uOrb[0].w * 3.5;
    vec2 uv = q * 1.05 + 0.5;
    vec2 uvD = uv + curlish(uv, t * 0.04) * (12.0 + 12.0 * uOrb[2].x);
    float f = fluidNoise(uvD, t);
    float swirl = snoise(vec3(uvD * 0.8 + f * 1.5, t * 0.035)) * 0.5 + 0.5;
    float n = f * 0.5 + 0.5;
    vec3 base = mix(uOrb[4].rgb * 0.85, uOrb[4].rgb * 0.92, uOrb[2].y);
    vec3 flow = uOrb[5].rgb * 0.95;
    vec3 shadow = mix(uOrb[5].rgb * 0.45, uOrb[5].rgb * 0.75, uOrb[2].y);
    vec3 accent = mix(
        mix(uOrb[3].rgb, uOrb[5].rgb, 0.5),
        mix(uOrb[3].rgb, uOrb[4].rgb, 0.5), uOrb[2].y);
    vec3 col = mix(base, flow, smoothstep(0.2, 0.5, n));
    col = mix(col, uOrb[3].rgb, smoothstep(0.35, 0.65, n + swirl * 0.25));
    col = mix(col, shadow, smoothstep(0.6, 0.85, swirl) * 0.55);
    return mix(col, accent, smoothstep(0.5, 0.8, n * swirl) * 0.35);
}

float orbSdf(vec2 q) {
    float breathe = sin(uOrb[0].z * 2.2);
    float radius = 0.64 * (1.0 + 0.045 * breathe * (1.0 - uOrb[1].x));
    radius = mix(radius, 0.50, uOrb[1].x);
    // atan(0, 0) is undefined and can leave a black center pixel at odd sizes.
    if (dot(q, q) < 0.00000001) return -radius;
    float angle = atan(q.y, q.x);
    float wobble = 0.006 * sin(2.0 * angle + uOrb[0].z * 0.7)
        + 0.004 * sin(3.0 * angle - uOrb[0].z * 1.1);
    return length(q) - (1.0 + wobble) * radius;
}

vec2 orbNormal(vec2 q) {
    float e = 0.003;
    float dx = orbSdf(q + vec2(e, 0.0)) - orbSdf(q - vec2(e, 0.0));
    float dy = orbSdf(q + vec2(0.0, e)) - orbSdf(q - vec2(0.0, e));
    return normalize(vec2(dx, dy) + 0.00001);
}

float domeOf(float d) {
    float depth = clamp(-d / 0.16, 0.0, 1.0);
    return sqrt(1.0 - (1.0 - depth) * (1.0 - depth));
}

float fresnelOf(float d) { return pow(1.0 - domeOf(d), 3.0); }

float bandProfile(float edgeDistance, float width) {
    float inward = 1.0 - clamp(edgeDistance / width, 0.0, 1.0);
    return smoothstep(0.0, 0.004, edgeDistance) * inward * inward;
}

vec3 glassInterior(vec2 q, float d) {
    float dome = domeOf(d);
    vec3 col = fluidInterior(q) * mix(mix(0.60, 0.78, uOrb[2].y), 1.0, dome);
    // The page is transparent here. Use a matching ambient tint for the small
    // reflected edge contribution instead of baking in iOS's full-screen backdrop.
    vec3 ambient = mix(uOrb[4].rgb * 0.25, mix(uOrb[3].rgb, vec3(1.0), 0.7), uOrb[2].y);
    col = mix(col, ambient, mix(0.10, 0.16, uOrb[2].y) * (1.0 - dome));
    vec3 rim = vec3(fresnelOf(d - 0.0035), fresnelOf(d), fresnelOf(d + 0.0035));
    col += mix(vec3(0.55, 0.72, 1.0) * 0.9, vec3(0.8), uOrb[2].y) * rim;
    // Both light bands vanish outside this inner edge strip. Avoid four SDF
    // evaluations for the normal everywhere else, including the fluid's center.
    if (d > -0.055 && d < 0.0) {
        vec2 normal = orbNormal(q);
        vec2 keyDirection = normalize(vec2(-0.55, 0.83));
        float key = bandProfile(-d, 0.055)
            * clamp((dot(normal, keyDirection) - 0.1) / 0.9, 0.0, 1.0);
        float fill = bandProfile(-d, 0.035)
            * clamp((dot(normal, -keyDirection) - 0.3) / 0.7, 0.0, 1.0);
        col += vec3(1.0, 0.98, 0.95) * key * 0.85
            + vec3(0.7, 0.85, 1.0) * fill * 0.4;
    }
    vec2 highlight = (q - vec2(-0.28, 0.32)) * vec2(1.0, 2.0);
    col += vec3(1.0) * exp(-dot(highlight, highlight) * 30.0) * 0.22;
    return mix(1.0 - exp(-col * 1.35), clamp(col, 0.0, 1.0), uOrb[2].y);
}

float listeningRings(float outsideDistance) {
    // These states have zero amplitude or fade, regardless of ripple phase.
    if (uOrb[1].x <= 0.0 || uOrb[1].z <= 0.04 || outsideDistance <= 0.0) return 0.0;
    float amplitude = smoothstep(0.04, 0.35, uOrb[1].z) * mix(0.35, 2.0, uOrb[1].z);
    float reach = mix(8.0, 4.5, uOrb[1].z);
    float fade = smoothstep(0.0, 0.02, outsideDistance) * exp(-outsideDistance * reach);
    float inward = pow(0.5 + 0.5 * sin(outsideDistance * 25.0 + uOrb[1].w), 12.0);
    return inward * fade * 0.12 * amplitude * uOrb[1].x;
}

vec4 renderOrb(vec2 coord) {
    float minDimension = uOrb[2].z;
    vec2 q = (coord - uOrb[0].xy * 0.5) * 1.28 / minDimension;
    q.y = -q.y;
    float extent = 1.0 - smoothstep(0.92, 1.075, length(q));
    if (extent <= 0.0) return vec4(0.0);
    float d = orbSdf(q);
    float aa = 1.92 / minDimension;
    float mask = 1.0 - smoothstep(-aa, aa, d);
    float alpha = 1.0;
    vec3 premultiplied = vec3(0.0);
    // Opaque interior pixels completely cover the halo and listening rings.
    if (mask < 1.0) {
        float outsideDistance = max(d, 0.0);
        float glow = exp(-outsideDistance * 6.0)
            * (0.10 + 0.16 * uOrb[1].x * uOrb[1].z + 0.04 * uOrb[1].y);
        float glowExtent = 1.0 - smoothstep(mix(0.64, 0.92, uOrb[1].x), 1.075, length(q));
        float glowAlpha = clamp(glow * mix(3.0, 2.2, uOrb[2].y), 0.0, 1.0) * glowExtent;
        float ringAlpha = clamp(listeningRings(outsideDistance) * mix(1.0, 1.2, uOrb[2].y), 0.0, 1.0) * extent;
        vec3 glowColor = mix(uOrb[4].rgb, mix(uOrb[4].rgb, vec3(1.0), 0.2), uOrb[2].y);
        vec3 ringColor = mix(uOrb[4].rgb, mix(uOrb[4].rgb, uOrb[5].rgb, 0.5), uOrb[2].y);
        alpha = ringAlpha + glowAlpha * (1.0 - ringAlpha);
        premultiplied = ringColor * ringAlpha + glowColor * glowAlpha * (1.0 - ringAlpha);
    }
    if (mask > 0.0) {
        premultiplied = mix(premultiplied, glassInterior(q, d), mask);
        alpha = mix(alpha, 1.0, mask);
    }
    return vec4(premultiplied, alpha);
}

void main() {
    vec2 res = vec2(uOrb[0].x, uOrb[0].y);
    vec2 uv = gl_FragCoord.xy / res;
    float t = uOrb[0].w;
    float themeY = uOrb[2].y;   // 1 = day(千禧), 0 = night(霓虹)

    // ── 流体域扭曲（大理石熔岩）──
    float s = min(res.x, res.y) / 380.0;
    vec2 p = (uv - 0.5) * s;
    vec2 dq = p * 1.6 + 0.5;
    vec2 warp = curlish(dq, t * 0.055) * 11.0;
    float f = fluidNoise(dq + warp, t * 0.55);
    float swirl = snoise(vec3((dq + warp) * 0.9 + f * 1.7, t * 0.06)) * 0.5 + 0.5;
    float n = f * 0.5 + 0.5;

    float k  = smoothstep(0.34, 0.66, n);
    float k2 = smoothstep(0.40, 0.80, n + swirl * 0.18);
    float k3 = smoothstep(0.68, 0.96, swirl);

    vec3 light = uOrb[3].rgb;
    vec3 mid   = uOrb[4].rgb;
    vec3 dark  = uOrb[5].rgb;

    // ── 千禧旧核：上半钴蓝天（带云），下半荧光草地 ──
    // 地平线位置（0=顶 1=底），带一点流动起伏
    float up = 1.0 - uv.y;   // gl_FragCoord.y=0 在页面底部，1-uv.y 才是「从顶往下的高度」
    float horizon = 0.58 + 0.035 * snoise(vec3(uv.x * 2.2, t * 0.05, 0.0));
    float hz = smoothstep(horizon - 0.08, horizon + 0.14, up);

    // 天空：顶深钴蓝 → 地平线浅青，云由噪声拉出来
    vec3 skyTop = vec3(0.02, 0.30, 0.92);
    vec3 skyLow = vec3(0.70, 0.90, 1.00);
    vec3 sky = mix(skyTop, skyLow, pow(clamp(up / max(horizon, 0.001), 0.0, 1.0), 1.55));
    // 云：把噪声扳成厚实的白色团块
    float cloudN = fluidNoise(uv * vec2(1.6, 2.4) + vec2(t * 0.01, 0.0), t * 0.35);
    float cloud = smoothstep(0.18, 0.55, cloudN * 0.9 + 0.25 * uOrb[4].x);
    sky = mix(sky, vec3(1.0), cloud * (1.0 - hz) * 0.85);
    // 草地：地平线亮黄绿 → 底部深绿
    vec3 grassTop = vec3(0.66, 0.95, 0.30);
    vec3 grassLow = vec3(0.10, 0.48, 0.03);
    vec3 grass = mix(grassTop, grassLow, clamp((up - horizon) / max(1.0 - horizon, 0.001), 0.0, 1.0));
    // 草地里也有熔岩流纹，只是换成绿调
    grass = mix(grass, grass * (0.55 + 0.9 * n), 0.55);
    vec3 mill = mix(sky, grass, hz);

    // ── 熔岩大理石调色（夜间霓虹用）──
    vec3 col = mix(light, mid, k);
    col = mix(col, dark, k2 * 0.96);
    col = mix(col, dark * 0.42, k3 * 0.62);
    col += (vec3(1.0) - col) * smoothstep(0.86, 1.0, n * 1.05) * 0.22;

    if (themeY > 0.5) {
        // 白天：千禧底色 75% + 熔岩流纹折射 25%
        col = mix(mill, col, 0.30);
        // 从地平线往下压一点光，增加「旧壁纸」的塑料感
        col = mix(col, col * vec3(1.05, 1.02, 0.92), hz * 0.35);
    } else {
        // ══ 夜间霓虹：黑底 + 互不相连的细长色脉 ══
        vec3 night = vec3(0.006, 0.005, 0.016) * (0.75 + 0.5 * n);

        // 脉：熔岩场里的「脊线」——用 1-|n-0.5| 取亮带，细、弯、有分叉
        float ridgeA = 1.0 - abs(n * 2.0 - 1.0);            // 脊线
        float ridgeB = 1.0 - abs(swirl * 2.0 - 1.0);
        float vein = smoothstep(0.80, 0.97, ridgeA) * 0.9
                   + smoothstep(0.84, 0.975, ridgeB) * 0.5;
        float core = smoothstep(0.93, 0.995, ridgeA) * 0.5
                   + smoothstep(0.94, 0.995, ridgeB) * 0.22;

        // 切断：用低频噪声划出边界，边界附近脉熄灭 → 脉互不相连
        float cut = snoise(vec3(uv * vec2(res.x / max(res.y, 1.0), 1.0) * 2.0, t * 0.03));
        float keep = smoothstep(0.02, 0.26, cut);
        // 再切一刀更细的，避免大块连片
        float cut2 = snoise(vec3(uv * 3.3 + 7.1, t * 0.05));
        keep *= smoothstep(-0.05, 0.20, cut2);
        vein *= keep; core *= keep;

        // 色相：一刀切品红、一刀切绿、一刀切红，由同一 cut 决定各自的区间
        float hueSeed = snoise(vec3(uv * 1.3 + 11.0, 0.0)) * 0.5 + 0.5;
        float hue = fract(hueSeed * 1.6 + t * 0.04);
        vec3 cMag = vec3(1.00, 0.13, 0.74);
        vec3 cGrn = vec3(0.16, 1.00, 0.40);
        vec3 cRed = vec3(1.00, 0.13, 0.10);
        vec3 neon;
        if (hue < 0.34)      neon = mix(cMag, cGrn, smoothstep(0.0, 0.34, hue));
        else if (hue < 0.67) neon = mix(cGrn, cRed, smoothstep(0.34, 0.67, hue));
        else                 neon = mix(cRed, cMag, smoothstep(0.67, 1.0, hue));

        col = night + neon * vein * 0.95 + neon * core * 0.35;
        col *= 0.28 + 0.72 * smoothstep(0.05, 0.55, vein);
        col *= 0.90 + 0.12 * uOrb[1].z;
    }

    // ── 菲涅尔透镜：按屏幕径向距离做折射 + 边缘色散 ──
    // 正中心弱、越往四角越强，模拟厚玻璃球/曲面透镜
    float rad = length((uv - 0.5) * vec2(res.x / res.y, 1.0));
    float kf = 0.22 + 0.30 * themeY;   // 白天更明显
    // 边缘位移：把采样偏移一小段，产生「光被弯折」的感觉
    vec2 lensUV = uv + (uv - 0.5) * (rad * rad) * (0.10 + 0.16 * themeY);
    // 用流体噪声把折射变得像大理石纹路一样不规则
    float refr = fluidNoise(lensUV * 1.3 + 3.7, t * 0.4) * 0.06 * themeY;
    lensUV += vec2(refr, -refr * 0.7);
    // 色散：R/G/B 各自偏移一点
    float ca = rad * rad * (0.012 + 0.02 * themeY);
    col.r = mix(col.r, col.r * (1.0 + ca * 1.4), 0.6);
    col.b = mix(col.b, col.b * (1.0 - ca * 0.9), 0.6);
    // 透镜高光：左上高光斑 + 边缘亮环
    vec2 hp = (uv - vec2(0.24, 0.86));
    col += vec3(1.0) * exp(-dot(hp, hp) * 90.0) * (0.10 + 0.10 * themeY);
    // 菲涅尔边缘：按 rad 做 (1-cos)^3 式的边缘增亮
    float fres = pow(clamp(rad / 1.05, 0.0, 1.0), 3.0);
    col = mix(col, col + mix(vec3(0.55, 0.75, 1.0), vec3(0.85, 1.0, 0.7), themeY) * 0.55, fres * (0.35 + 0.35 * themeY));
    // 中心轻微压暗，强化透镜立体感
    col *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 0.35, rad)) * themeY;

    gl_FragColor = vec4(col, 1.0);
}`;;

  var VS_SRC = 'attribute vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }';

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0]+h[0]+h[1]+h[1]+h[2]+h[2];
    var n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function makeCanvas() {
    var c = document.querySelector('canvas.bg-orb');
    if (!c) {
      c = document.createElement('canvas');
      c.className = 'bg-orb';
      c.setAttribute('aria-hidden', 'true');
      document.body.insertBefore(c, document.body.firstChild);
      c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;display:block';
    }
    return c;
  }

  var tries = 0;
  function start() {
    var canvas = makeCanvas();
    var gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' })
          || canvas.getContext('experimental-webgl', { alpha: true })
          || canvas.getContext('webgl');
    if (!gl) {
      // 有的 WebView 首次 getContext 会失败，等一帧再试，别急着隐藏画布
      if (++tries < 20) { setTimeout(start, 120); return; }
      window.__fail='nogl'; return;
    }

    function sh(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        console.error('orb shader:', gl.getShaderInfoLog(s));
        window.__shaderErr = gl.getShaderInfoLog(s);
        return null;
      }
      return s;
    }
    var vs = sh(gl.VERTEX_SHADER, VS_SRC), fs = sh(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) { window.__fail='shader'; return; }
    var prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { window.__fail='link'; return; }

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    var uOrb = gl.getUniformLocation(prog, 'uOrb');
    if (!uOrb) { window.__fail = 'no-uOrb'; return; }

    // ── 默认配色：贝壳白蓝（可被 setPalette 覆盖）─
    var LIGHT = [0.46, 0.51, 0.57];
    var MID = [0.11, 0.13, 0.16];
    var DARK = [0.010, 0.012, 0.016];
    var theme = 0; // 0 = 深色主题（黑银）

    // 让外部能改色：写入本地变量，下一帧生效
    window.MarbleLava._apply = function (p) {
      if (p.light) LIGHT = p.light;
      if (p.mid) MID = p.mid;
      if (p.dark) DARK = p.dark;
      if (typeof p.theme === 'number') theme = p.theme;
    };

    var W = 0, H = 0, t0 = performance.now(), raf = 0;

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = Math.round(window.innerWidth * dpr), h = Math.round(window.innerHeight * dpr);
      if (w === W && h === H) return;
      W = canvas.width = w; H = canvas.height = h;
      gl.viewport(0, 0, W, H);
    }

    function frame(now) {
      if (!gl || gl.isContextLost() || !uOrb) { raf = requestAnimationFrame(frame); return; }
      if (canvas.style.display !== 'block') canvas.style.display = 'block';
      resize();
      var t = (now - t0) / 1000;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // uOrb[0] = (width, height, time, time2); uOrb[1] = (listening, connecting, level, ripple)
      // uOrb[2] = (?, lightTheme, minDim, 0)
      // uOrb[3] = light, uOrb[4] = mid, uOrb[5] = dark
      var u = new Float32Array(24);
      u[0] = W; u[1] = H; u[2] = t; u[3] = t;
      u[4] = 0; u[5] = 0; u[6] = 0.5 + 0.5 * Math.sin(t * 1.15); u[7] = 0;
      u[8] = 0.0; u[9] = theme; u[10] = Math.min(W, H); u[11] = 0;
      u[12] = LIGHT[0]; u[13] = LIGHT[1]; u[14] = LIGHT[2];
      u[16] = MID[0]; u[17] = MID[1]; u[18] = MID[2];
      u[20] = DARK[0]; u[21] = DARK[1]; u[22] = DARK[2];
      gl.uniform4fv(uOrb, u);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(frame);
    }
    resize();
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { cancelAnimationFrame(raf); }
      else { t0 = performance.now() - 1000; raf = requestAnimationFrame(frame); }
    });
  }
  // ── 对外 API：切换配色 ──────────────────────────────────
  // 传 {light:[r,g,b], mid:[...], dark:[...]}，取值 0..1
  var api = { palettes: null, current: null, _apply: null };
  api.setPalette = function (p) {
    if (!p) return;
    if (api._apply) api._apply(p);
  };
  window.MarbleLava = api;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
