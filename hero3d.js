/* Datewise hero — Three.js floating glass calendar cube (lazy-loaded).
   Pinned cdnjs Three.js. Slow rotation + mouse/touch parallax.
   Caps DPR at 2, pauses when offscreen or tab hidden.
   Only runs if app.js confirmed WebGL + not reduced-motion. */
(function () {
  'use strict';
  var THREE = window.THREE;
  var sceneEl = document.getElementById('heroScene');
  if (!THREE || !sceneEl) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  try {
    var W = Math.min(sceneEl.clientWidth || 420, 520);
    var H = Math.max(300, Math.min(W, 460));

    var renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); // cap DPR at 2
    renderer.setSize(W, H, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = 'auto';
    renderer.domElement.style.display = 'block';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    sceneEl.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
    camera.position.set(0, 0.4, 6.2);

    // glass-ish material
    var glass = new THREE.MeshPhysicalMaterial({
      color: 0x9fb8ff, metalness: 0.0, roughness: 0.08, transmission: 0.9, transparent: true,
      opacity: 1, thickness: 1.2, ior: 1.45, clearcoat: 1.0, clearcoatRoughness: 0.1,
      emissive: 0x2563eb, emissiveIntensity: 0.06, side: THREE.DoubleSide
    });

    var cubeSize = 2.4;
    var geometry = new THREE.BoxGeometry(cubeSize, cubeSize, cubeSize);
    var cube = new THREE.Mesh(geometry, glass);
    scene.add(cube);

    // edges
    var edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0x6366f1, transparent: true, opacity: 0.55 })
    );
    cube.add(edges);

    // date digits texture on front face
    function digitTexture() {
      var canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
      var ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);
      var now = new Date();
      ctx.fillStyle = 'rgba(37,99,235,0.14)'; ctx.fillRect(0, 0, 256, 256);
      // header
      ctx.fillStyle = '#2563EB'; ctx.fillRect(0, 0, 256, 44);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
      var months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
      ctx.fillText(months[now.getMonth()], 128, 32);
      // day number
      ctx.fillStyle = '#0B1220'; ctx.font = 'bold 120px sans-serif';
      ctx.fillText(String(now.getDate()), 128, 175);
      // weekday
      ctx.fillStyle = '#5B6478'; ctx.font = '22px sans-serif';
      var days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
      ctx.fillText(days[now.getDay()], 128, 220);
      var tex = new THREE.CanvasTexture(canvas); tex.needsUpdate = true; return tex;
    }

    var digitFace = new THREE.Mesh(
      new THREE.PlaneGeometry(cubeSize * 0.92, cubeSize * 0.92),
      new THREE.MeshBasicMaterial({ map: digitTexture(), transparent: true })
    );
    digitFace.position.z = cubeSize / 2 + 0.001;
    cube.add(digitFace);

    // lights
    scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    var key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(4, 6, 5); scene.add(key);
    var rim = new THREE.PointLight(0x8b5cf6, 0.8, 30); rim.position.set(-5, -2, 3); scene.add(rim);
    var fill = new THREE.PointLight(0x2563eb, 0.5, 30); fill.position.set(5, 2, -3); scene.add(fill);

    // small floating accents
    var accents = [];
    for (var i = 0; i < 3; i++) {
      var a = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), new THREE.MeshPhysicalMaterial({ color: i === 1 ? 0xF59E0B : 0x8B5CF6, roughness: 0.3, metalness: 0.1, transparent: true, opacity: 0.85 }));
      a.position.set((Math.random() - 0.5) * 5, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 2 - 1);
      scene.add(a); accents.push(a);
    }

    // parallax targets
    var targetRX = 0, targetRY = 0;
    function onPointer(clientX, clientY) {
      var rect = renderer.domElement.getBoundingClientRect();
      var px = ((clientX - rect.left) / rect.width - 0.5) * 2;
      var py = ((clientY - rect.top) / rect.height - 0.5) * 2;
      targetRY = px * 0.5; targetRX = -py * 0.35;
    }
    sceneEl.addEventListener('pointermove', function (e) { onPointer(e.clientX, e.clientY); }, { passive: true });
    sceneEl.addEventListener('touchmove', function (e) { if (e.touches && e.touches[0]) onPointer(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    sceneEl.addEventListener('pointerleave', function () { targetRX = 0; targetRY = 0; });

    // pause when offscreen or hidden
    var visible = true, pageVisible = !document.hidden, running = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; if (visible && pageVisible) start(); else stop(); }, { threshold: 0.01 }).observe(sceneEl);
    }
    document.addEventListener('visibilitychange', function () { pageVisible = !document.hidden; if (pageVisible && visible) start(); else stop(); });

    var clock = new THREE.Clock();
    var raf = null;
    function frame() {
      raf = requestAnimationFrame(frame);
      var dt = Math.min(clock.getDelta(), 0.05);
      cube.rotation.y += dt * 0.35; // slow rotation
      cube.rotation.x += dt * 0.08;
      // smooth parallax
      cube.rotation.y += (targetRY - 0) * 0.02;
      cube.position.x += (targetRY * 0.25 - cube.position.x) * 0.05;
      cube.position.y += (targetRX * 0.25 - cube.position.y) * 0.05;
      cube.rotation.x += targetRX * 0.02;
      accents.forEach(function (a, idx) { a.rotation.x += dt * (0.4 + idx * 0.1); a.rotation.y += dt * 0.3; a.position.y += Math.sin(clock.elapsedTime + idx) * 0.001; });
      renderer.render(scene, camera);
    }
    function start() { if (!running) { running = true; clock.start(); if (raf == null) frame(); } }
    function stop() { running = false; if (raf != null) { cancelAnimationFrame(raf); raf = null; } }

    // responsive resize
    function onResize() { var w = Math.min(sceneEl.clientWidth || W, 520); var h = Math.max(300, Math.min(w, 460)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
    window.addEventListener('resize', onResize, { passive: true });

    sceneEl.classList.add('has-three');
    frame();
  } catch (err) {
    // graceful fallback to CSS 3D cube
    sceneEl.classList.add('no-webgl');
    sceneEl.classList.remove('has-three');
  }
})();
