/* Almosa 3D LOGO —— 两条悬链线 + 对称轴，纯铜材质，缓慢庄严地旋转
 * 依赖：three.js（全局 THREE）
 * 用法：<canvas id="logo3d"></canvas>
 */
(function () {
  "use strict";

  // 悬链线（与原 logo.svg 同一方程，y 向下为正）
  var A = 342.32, CX = 809, Y0 = 500;
  function upperY(x) { return A * (Math.cosh((x - CX) / A) - 1) + 208; }
  function lowerY(x) { return 680 - A * (Math.cosh((x - CX) / A) - 1); }

  function sample(fn, ymin, ymax, steps) {
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var x = 1618 * i / steps;
      var y = fn(x);
      if (y >= ymin && y <= ymax) pts.push(new THREE.Vector3(x - CX, -(y - Y0), 0));
    }
    return pts;
  }

  function boot() {
    var canvas = document.getElementById("logo3d");
    if (!canvas || !window.THREE) return;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    } catch (e) { canvas.style.display = "none"; return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(34, 1, 1, 20000);
    camera.position.set(0, 0, 2900);

    // ── 纯铜材质 ──
    var copper = new THREE.MeshStandardMaterial({
      color: 0xb06a3a,
      metalness: 1.0,
      roughness: 0.30,
      envMapIntensity: 1.5
    });

    // 环境贴图：用 canvas 画一张渐变全景，铜才有东西反射
    var pmrem = new THREE.PMREMGenerator(renderer);
    (function () {
      var c = document.createElement("canvas");
      c.width = 512; c.height = 256;
      var g = c.getContext("2d");
      var grd = g.createLinearGradient(0, 0, 0, 256);
      grd.addColorStop(0.00, "#ffffff");
      grd.addColorStop(0.30, "#d9e8ff");
      grd.addColorStop(0.55, "#8fa6c8");
      grd.addColorStop(0.78, "#3a4a63");
      grd.addColorStop(1.00, "#0a0e16");
      g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
      var s1 = g.createRadialGradient(360, 60, 0, 360, 60, 90);
      s1.addColorStop(0, "rgba(255,255,255,1)");
      s1.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = s1; g.fillRect(260, 0, 220, 160);
      var s2 = g.createRadialGradient(90, 170, 0, 90, 170, 80);
      s2.addColorStop(0, "rgba(255,214,170,0.9)");
      s2.addColorStop(1, "rgba(255,214,170,0)");
      g.fillStyle = s2; g.fillRect(0, 90, 200, 170);
      var tex = new THREE.CanvasTexture(c);
      tex.mapping = THREE.EquirectangularReflectionMapping;
      if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
      scene.environment = pmrem.fromEquirectangular(tex).texture;
    })();

    var key = new THREE.DirectionalLight(0xfff3e0, 2.4);
    key.position.set(-1200, 900, 1400);
    scene.add(key);
    var fill = new THREE.DirectionalLight(0x9fc4ff, 0.9);
    fill.position.set(1400, -600, 900);
    scene.add(fill);
    var rim = new THREE.DirectionalLight(0xff9a5a, 1.2);
    rim.position.set(0, -1200, -800);
    scene.add(rim);

    var logo = new THREE.Group();
    scene.add(logo);

    // 有体积的圆柱段拼成粗铜杆（比 Line 便宜且能反光）
    function tube(points, radius) {
      var group = new THREE.Group();
      var upVec = new THREE.Vector3(0, 1, 0);
      for (var i = 0; i < points.length - 1; i++) {
        var a = points[i], b = points[i + 1];
        var dir = new THREE.Vector3().subVectors(b, a);
        var len = dir.length();
        if (len < 1e-3) continue;
        var geo = new THREE.CylinderGeometry(radius, radius, len, 8, 1, true);
        var mesh = new THREE.Mesh(geo, copper);
        mesh.position.copy(a).addScaledVector(dir, 0.5);
        mesh.quaternion.setFromUnitVectors(upVec, dir.clone().normalize());
        group.add(mesh);
      }
      [points[0], points[points.length - 1]].forEach(function (p) {
        var s = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), copper);
        s.position.copy(p);
        group.add(s);
      });
      return group;
    }

    var up = sample(upperY, 30, 970, 240);
    var lo = sample(lowerY, 30, 970, 240);
    var axis = [new THREE.Vector3(0, -(28 - Y0), 0), new THREE.Vector3(0, -(972 - Y0), 0)];

    var R = 40;   // 杆径放大一点，铜的通体感更强
    logo.add(tube(up, R));
    logo.add(tube(lo, R));
    logo.add(tube(axis, R));

    // ── 旋转：匀速慢转 + 极缓俯仰，庄严不轻浮 ──
    var t0 = performance.now();
    var wantReduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function resize() {
      var w = canvas.clientWidth || 320, h = canvas.clientHeight || 320;
      var dpr = renderer.getPixelRatio();
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        // 方形画布上 logo 最大投影宽 ≈ 1700、视野 34°；离 2900 时半宽余量足够
        // 竖屏窄画幅时按宽高比补偿（相机拉远）
        camera.position.z = Math.max(2900, 2450 / Math.max(camera.aspect, 0.2));
      }
    }

    function frame(now) {
      resize();
      var t = (now - t0) / 1000;
      if (!wantReduce) {
        logo.rotation.y = t * 0.42;                        // 约 10°/s
        logo.rotation.x = 0.14 + 0.06 * Math.sin(t * 0.36); // 8 秒一个俯仰周期
        logo.rotation.z = 0.02 * Math.sin(t * 0.23);
      } else {
        logo.rotation.y = 0.35;
        logo.rotation.x = 0.14;
      }
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }
    resize();
    requestAnimationFrame(frame);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
