(function () {
  var canvas = document.getElementById("globeCanvas");
  var stage = document.getElementById("globeStage");
  var screensContainer = document.getElementById("globeScreens");
  if (!canvas || !stage || !screensContainer) return;

  var ctx = canvas.getContext("2d");
  var screens = Array.prototype.slice.call(screensContainer.querySelectorAll(".orbit-screen"));
  var sourceEl = document.getElementById("hudSource");
  var captionEl = document.getElementById("cursorCaption");
  var prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Distribute screens evenly on a Fibonacci sphere
  var goldenAngle = Math.PI * (3 - Math.sqrt(5));
  var nodes = screens.map(function (el, i) {
    var count = screens.length;
    var y = 1 - ((i + 0.5) / count) * 1.68 - 0.16; // keep slightly away from extreme poles
    var r = Math.sqrt(Math.max(0.05, 1 - y * y));
    var theta = goldenAngle * i;
    return {
      el: el,
      x: Math.cos(theta) * r,
      y: y,
      z: Math.sin(theta) * r,
      label: el.getAttribute("data-source") || el.getAttribute("data-channel") || "Channel"
    };
  });

  // Rotation state
  var rotY = 0.35;
  var rotX = 0.16;
  var velY = prefersReduced ? 0 : 0.0024;
  var velX = 0;
  var isDragging = false;
  var isHoveringNode = false;
  var activePointerId = null;
  var lastX = 0;
  var lastY = 0;
  var dragDistance = 0;
  var targetRotY = null;
  var targetRotX = null;

  var width = 0;
  var height = 0;
  var radius = 260;

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = stage.clientWidth;
    height = stage.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = Math.min(width, height) * (width < 760 ? 0.34 : 0.36);
  }

  function rotatePoint(x, y, z, rx, ry) {
    // Rotate around Y
    var cosY = Math.cos(ry);
    var sinY = Math.sin(ry);
    var x1 = x * cosY - z * sinY;
    var z1 = z * cosY + x * sinY;
    // Rotate around X
    var cosX = Math.cos(rx);
    var sinX = Math.sin(rx);
    var y2 = y * cosX - z1 * sinX;
    var z2 = z1 * cosX + y * sinX;
    return { x: x1, y: y2, z: z2 };
  }

  function drawGlobe() {
    ctx.clearRect(0, 0, width, height);
    var cx = width * 0.5;
    var cy = height * 0.5;
    var fov = radius * 3.1;

    // Subtle outer halo ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(252, 248, 239, 0.13)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inner equatorial reference ring
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(252, 248, 239, 0.05)";
    ctx.setLineDash([3, 7]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Latitude lines
    var latSteps = [-60, -30, 0, 30, 60];
    latSteps.forEach(function (deg) {
      var lat = (deg * Math.PI) / 180;
      var ly = Math.sin(lat);
      var lr = Math.cos(lat);
      ctx.beginPath();
      var started = false;
      for (var s = 0; s <= 64; s++) {
        var lon = (s / 64) * Math.PI * 2;
        var p = rotatePoint(Math.cos(lon) * lr, ly, Math.sin(lon) * lr, rotX, rotY);
        var scale = fov / (fov - p.z * radius);
        var sx = cx + p.x * radius * scale;
        var sy = cy + p.y * radius * scale;
        if (!started) {
          ctx.moveTo(sx, sy);
          started = true;
        } else {
          ctx.lineTo(sx, sy);
        }
      }
      ctx.strokeStyle = deg === 0 ? "rgba(252, 248, 239, 0.18)" : "rgba(252, 248, 239, 0.08)";
      ctx.lineWidth = deg === 0 ? 1 : 0.75;
      ctx.stroke();
    });

    // Longitude meridians
    for (var m = 0; m < 12; m++) {
      var lonAngle = (m / 12) * Math.PI * 2;
      ctx.beginPath();
      for (var k = 0; k <= 48; k++) {
        var latAngle = (k / 48) * Math.PI - Math.PI / 2;
        var px = Math.cos(latAngle) * Math.cos(lonAngle);
        var py = Math.sin(latAngle);
        var pz = Math.cos(latAngle) * Math.sin(lonAngle);
        var rp = rotatePoint(px, py, pz, rotX, rotY);
        var sc = fov / (fov - rp.z * radius);
        var gx = cx + rp.x * radius * sc;
        var gy = cy + rp.y * radius * sc;
        if (k === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.strokeStyle = "rgba(252, 248, 239, 0.075)";
      ctx.lineWidth = 0.75;
      ctx.stroke();
    }

    // Subtle broadcast crosshair ticks
    ctx.strokeStyle = "rgba(255, 49, 49, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy);
    ctx.lineTo(cx + 10, cy);
    ctx.moveTo(cx, cy - 10);
    ctx.lineTo(cx, cy + 10);
    ctx.stroke();
  }

  function updateScreens() {
    var cx = width * 0.5;
    var cy = height * 0.5;
    var fov = radius * 3.1;
    var orbitRadius = radius * 1.08;

    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var p = rotatePoint(node.x, node.y, node.z, rotX, rotY);
      var perspective = fov / (fov - p.z * orbitRadius);
      var sx = cx + p.x * orbitRadius * perspective;
      var sy = cy + p.y * orbitRadius * perspective;

      // Depth factor: -1 (back) to +1 (front)
      var depth = (p.z + 1) * 0.5;
      var scale = 0.62 + depth * 0.44;
      var opacity = 0.24 + depth * 0.76;
      var zIndex = Math.round(depth * 100) + 10;

      var el = node.el;
      var halfW = el.offsetWidth * 0.5;
      var halfH = el.offsetHeight * 0.5;

      el.style.transform =
        "translate3d(" +
        (sx - halfW).toFixed(1) +
        "px, " +
        (sy - halfH).toFixed(1) +
        "px, 0) scale(" +
        scale.toFixed(3) +
        ")";
      el.style.opacity = opacity.toFixed(3);
      el.style.zIndex = String(zIndex);
    }
  }

  function tick() {
    if (!isDragging) {
      if (targetRotY !== null && targetRotX !== null) {
        rotY += (targetRotY - rotY) * 0.08;
        rotX += (targetRotX - rotX) * 0.08;
        if (Math.abs(targetRotY - rotY) < 0.004 && Math.abs(targetRotX - rotX) < 0.004) {
          targetRotY = null;
          targetRotX = null;
        }
      } else {
        var baseSpin = prefersReduced ? 0 : isHoveringNode ? 0.0005 : 0.0024;
        velY += (baseSpin - velY) * 0.04;
        velX *= 0.92;
        rotY += velY;
        rotX = Math.max(-0.85, Math.min(0.85, rotX + velX));
      }
    }

    drawGlobe();
    updateScreens();
    requestAnimationFrame(tick);
  }

  // Pointer drag interaction
  stage.addEventListener("pointerdown", function (e) {
    if (e.target.closest(".globe-hint")) return;
    isDragging = true;
    activePointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDistance = 0;
    targetRotY = null;
    targetRotX = null;
    stage.classList.add("is-dragging");
  });

  window.addEventListener("pointermove", function (e) {
    if (captionEl && captionEl.classList.contains("is-visible")) {
      captionEl.style.transform =
        "translate3d(" + (e.clientX + 14) + "px, " + (e.clientY + 14) + "px, 0)";
    }
    if (!isDragging || e.pointerId !== activePointerId) return;
    var dx = e.clientX - lastX;
    var dy = e.clientY - lastY;
    dragDistance += Math.hypot(dx, dy);
    lastX = e.clientX;
    lastY = e.clientY;
    velY = dx * 0.0055;
    velX = -dy * 0.0045;
    rotY += velY;
    rotX = Math.max(-0.9, Math.min(0.9, rotX + velX));
  });

  function endDrag(e) {
    if (!isDragging || e.pointerId !== activePointerId) return;
    isDragging = false;
    activePointerId = null;
    stage.classList.remove("is-dragging");
  }

  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);

  // Node hover, focus, and click (ignore clicks if user was dragging)
  nodes.forEach(function (node) {
    var el = node.el;

    el.addEventListener("mouseenter", function () {
      isHoveringNode = true;
      if (sourceEl) sourceEl.textContent = node.label;
      if (captionEl) {
        captionEl.textContent = node.label + " — CLICK TO OPEN";
        captionEl.classList.add("is-visible");
      }
    });

    el.addEventListener("mouseleave", function () {
      isHoveringNode = false;
      if (sourceEl) sourceEl.textContent = "GLOBE // STANDBY";
      if (captionEl) captionEl.classList.remove("is-visible");
    });

    el.addEventListener("focus", function () {
      if (sourceEl) sourceEl.textContent = node.label;
      // Rotate globe smoothly so focused node faces viewer
      targetRotY = Math.atan2(node.x, node.z);
      targetRotX = -Math.asin(Math.max(-0.8, Math.min(0.8, node.y)));
    });

    el.addEventListener("click", function (e) {
      if (dragDistance > 8) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      var channel = el.getAttribute("data-channel");
      var highlight = el.getAttribute("data-highlight");
      if (window.openBroadcastChannel && channel) {
        window.openBroadcastChannel(channel, highlight);
      }
    });
  });

  window.addEventListener("resize", resize);
  resize();
  tick();
})();
