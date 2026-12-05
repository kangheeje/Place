import { FOG_EDGE_M } from '../domain/constants';

/**
 * One HTML document drives both Expo Web (iframe) and native (WebView).
 * Both maps are the same OpenStreetMap tiles. The top copy is fully desaturated
 * and masked to visited ground. An in pin erases that mask so the color tiles show.
 * shortcut: public OSM tiles, switch to a keyed provider if traffic grows.
 */
export function buildMapHtml(): string {
  const config = JSON.stringify({
    fogEdgeM: FOG_EDGE_M,
    fog: '#09090B',
    tiles: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  });

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
  <link href="https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.css" rel="stylesheet" />
  <style>
    html, body, #stack { margin: 0; height: 100%; background: #09090B; overflow: hidden; }
    #map-color, #gray-wrap, #map-gray, #fog, #pins, #boot { position: absolute; inset: 0; }
    #map-color { z-index: 0; }
    #gray-wrap {
      z-index: 1;
      pointer-events: none;
      -webkit-mask-mode: alpha;
      mask-mode: alpha;
      -webkit-mask-image: linear-gradient(transparent, transparent);
      mask-image: linear-gradient(transparent, transparent);
      -webkit-mask-size: 100% 100%;
      mask-size: 100% 100%;
      -webkit-mask-repeat: no-repeat;
      mask-repeat: no-repeat;
    }
    #map-gray { width: 100%; height: 100%; }
    #fog { z-index: 2; pointer-events: none; }
    #pins { z-index: 3; pointer-events: none; }
    #boot {
      z-index: 4;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 28px;
      text-align: center;
      background: #09090B;
      color: #A1A1AA;
      font: 13px/1.4 -apple-system, BlinkMacSystemFont, "Noto Sans KR", sans-serif;
    }
    .pin {
      position: absolute;
      width: 32px;
      height: 32px;
      transform: translate(-50%, -100%);
      border: 0;
      background: transparent;
      padding: 0;
      pointer-events: auto;
      cursor: pointer;
    }
    .pin .head {
      display: block;
      width: 16px;
      height: 16px;
      margin: 2px auto 0;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
    }
    .pin-in .head { background: #E10600; box-shadow: 0 0 0 2px #F4F4F5; }
    .pin-out .head { background: #0A0A0A; box-shadow: 0 0 0 2px #F4F4F5; }
    #puck {
      position: absolute;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: #fff;
      border: 3px solid #E10600;
      box-shadow: 0 0 0 7px rgba(225, 6, 0, 0.18);
      transform: translate(-50%, -50%);
      pointer-events: none;
      display: none;
      z-index: 3;
    }
    .maplibregl-ctrl-bottom-right { bottom: 112px !important; }
    .maplibregl-ctrl-attrib {
      font-size: 10px !important;
      background: rgba(14, 14, 16, 0.72) !important;
    }
    .maplibregl-ctrl-attrib a { color: #d4d4d8 !important; }
  </style>
</head>
<body>
  <div id="stack">
    <div id="map-color"></div>
    <div id="gray-wrap"><div id="map-gray"></div></div>
    <canvas id="fog"></canvas>
    <div id="pins"></div>
    <div id="puck"></div>
    <div id="boot">지도를 준비하는 중</div>
  </div>
  <script src="https://cdn.jsdelivr.net/npm/maplibre-gl@5.6.1/dist/maplibre-gl.js"></script>
  <script>
    const CONFIG = ${config};
    function rasterStyle(saturation) {
      return {
        version: 8,
        sources: {
          voyager: {
            type: 'raster',
            tiles: [CONFIG.tiles],
            tileSize: 256,
            attribution: '© OpenStreetMap',
          },
        },
        layers: [{
          id: 'voyager',
          type: 'raster',
          source: 'voyager',
          paint: {
            'raster-saturation': saturation,
            'raster-contrast': saturation < 0 ? -0.05 : 0.08,
          },
        }],
      };
    }
    const state = { visited: [], halos: [], pins: [], user: null };
    const pinNodes = new Map();
    let colorMap = null;
    let grayMap = null;
    let booted = false;
    let queued = null;
    let paintQueued = false;
    let gesture = false;
    let centered = false;
    const maskCanvas = document.createElement('canvas');

    function emit(payload) {
      const data = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(data);
      }
      if (window.parent && window.parent !== window) window.parent.postMessage(data, '*');
    }

    function metersToPixels(latitude, meters) {
      const zoom = colorMap.getZoom();
      const metersPerPixel = 156543.03392 * Math.cos(latitude * Math.PI / 180) / Math.pow(2, zoom);
      return meters / metersPerPixel;
    }

    function syncGray() {
      const center = colorMap.getCenter();
      grayMap.jumpTo({
        center: [center.lng, center.lat],
        zoom: colorMap.getZoom(),
        bearing: colorMap.getBearing(),
        pitch: colorMap.getPitch(),
      });
    }

    function requestPaint() {
      if (paintQueued) return;
      paintQueued = true;
      requestAnimationFrame(() => {
        paintQueued = false;
        paint();
      });
    }

    function paint() {
      if (!colorMap) return;
      syncGray();
      const width = colorMap.getContainer().clientWidth;
      const height = colorMap.getContainer().clientHeight;
      paintFog(width, height);
      paintGrayMask(width, height);
      placePins();
      placePuck();
    }

    function revealCircles() {
      const circles = state.visited.map((circle) => ({
        latitude: circle.latitude,
        longitude: circle.longitude,
        radiusM: circle.radiusM,
      }));
      // Color fades out by outerM. Keep a gray apron past that edge so the fade
      // lands on the grayscale map instead of dropping straight into the fog.
      for (const halo of state.halos) {
        circles.push({ latitude: halo.latitude, longitude: halo.longitude, radiusM: halo.outerM + 48 });
      }
      return circles;
    }

    function paintFog(width, height) {
      const canvas = document.getElementById('fog');
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
      const ctx = canvas.getContext('2d');
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = CONFIG.fog;
      ctx.fillRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'destination-out';
      for (const circle of revealCircles()) {
        punch(ctx, circle.latitude, circle.longitude, circle.radiusM, CONFIG.fogEdgeM);
      }
    }

    function punch(ctx, latitude, longitude, radiusM, edgeM) {
      const point = colorMap.project([longitude, latitude]);
      const radius = metersToPixels(latitude, radiusM);
      if (radius < 1) return;
      const inner = Math.max(0, radius - metersToPixels(latitude, edgeM));
      const gradient = ctx.createRadialGradient(point.x, point.y, inner, point.x, point.y, radius);
      gradient.addColorStop(0, 'rgba(0,0,0,1)');
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }

    function paintGrayMask(width, height) {
      const scale = 0.5;
      maskCanvas.width = Math.max(1, Math.round(width * scale));
      maskCanvas.height = Math.max(1, Math.round(height * scale));
      const ctx = maskCanvas.getContext('2d');
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
      for (const circle of revealCircles()) {
        const point = colorMap.project([circle.longitude, circle.latitude]);
        const radius = metersToPixels(circle.latitude, circle.radiusM);
        if (radius < 1) continue;
        const inner = Math.max(0, radius - metersToPixels(circle.latitude, CONFIG.fogEdgeM));
        const gradient = ctx.createRadialGradient(point.x, point.y, inner, point.x, point.y, radius);
        gradient.addColorStop(0, 'rgba(255,255,255,1)');
        gradient.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'destination-out';
      for (const halo of state.halos) {
        const point = colorMap.project([halo.longitude, halo.latitude]);
        const outer = metersToPixels(halo.latitude, halo.outerM);
        const inner = metersToPixels(halo.latitude, halo.innerM);
        if (outer < 1) continue;
        const gradient = ctx.createRadialGradient(point.x, point.y, Math.min(inner, outer), point.x, point.y, outer);
        gradient.addColorStop(0, 'rgba(0,0,0,1)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(point.x, point.y, outer, 0, Math.PI * 2);
        ctx.fill();
      }
      const wrap = document.getElementById('gray-wrap');
      const url = maskCanvas.toDataURL('image/png');
      wrap.style.webkitMaskImage = 'url(' + url + ')';
      wrap.style.maskImage = 'url(' + url + ')';
    }

    function placePins() {
      const root = document.getElementById('pins');
      const seen = new Set();
      for (const pin of state.pins) {
        seen.add(pin.id);
        let node = pinNodes.get(pin.id);
        if (!node) {
          node = document.createElement('button');
          node.type = 'button';
          node.innerHTML = '<span class="head"></span>';
          node.addEventListener('click', (event) => {
            event.stopPropagation();
            emit({ type: 'pin', id: pin.id });
          });
          root.appendChild(node);
          pinNodes.set(pin.id, node);
        }
        node.className = 'pin pin-' + pin.rating;
        node.setAttribute('aria-label', pin.rating === 'in' ? '인 핀' : '아웃 핀');
        const point = colorMap.project([pin.longitude, pin.latitude]);
        node.style.left = point.x + 'px';
        node.style.top = point.y + 'px';
      }
      for (const [id, node] of pinNodes) {
        if (!seen.has(id)) {
          node.remove();
          pinNodes.delete(id);
        }
      }
    }

    function placePuck() {
      const puck = document.getElementById('puck');
      if (!state.user) {
        puck.style.display = 'none';
        return;
      }
      const point = colorMap.project([state.user.longitude, state.user.latitude]);
      puck.style.display = 'block';
      puck.style.left = point.x + 'px';
      puck.style.top = point.y + 'px';
    }

    function applyCamera(message) {
      if (message.camera === 'fit' && message.fitPoints && message.fitPoints.length) {
        let target = message.fitPoints[0];
        let best = Infinity;
        const origin = message.user || target;
        for (const point of message.fitPoints) {
          const dLat = point.latitude - origin.latitude;
          const dLng = point.longitude - origin.longitude;
          const score = dLat * dLat + dLng * dLng;
          if (score < best) {
            best = score;
            target = point;
          }
        }
        colorMap.easeTo({ center: [target.longitude, target.latitude], zoom: 16.6, duration: 600 });
        centered = true;
        return;
      }
      if ((message.camera === 'jump' || message.camera === 'ease') && message.user) {
        const zoom = centered ? colorMap.getZoom() : 16.6;
        colorMap.easeTo({
          center: [message.user.longitude, message.user.latitude],
          zoom: zoom,
          duration: message.camera === 'jump' ? 0 : 450,
        });
        centered = true;
      }
    }

    function apply(message) {
      if (!message || message.type !== 'state') return;
      state.visited = message.visited || [];
      state.halos = message.halos || [];
      state.pins = message.pins || [];
      state.user = message.user || null;
      applyCamera(message);
      requestPaint();
    }

    window.__fromHost = function (message) {
      const payload = typeof message === 'string' ? JSON.parse(message) : message;
      if (!booted) {
        queued = payload;
        return;
      }
      apply(payload);
    };

    window.addEventListener('message', (event) => {
      if (!event.data || event.data.type !== 'state') return;
      window.__fromHost(event.data);
    });

    function boot() {
      if (typeof maplibregl === 'undefined') {
        emit({ type: 'error', message: '지도 라이브러리를 불러오지 못했습니다.' });
        return;
      }
      colorMap = new maplibregl.Map({
        container: 'map-color',
        style: rasterStyle(0.15),
        center: [127.0558, 37.5447],
        zoom: 16.6,
        fadeDuration: 0,
        attributionControl: true,
        dragRotate: false,
        pitchWithRotate: false,
      });
      grayMap = new maplibregl.Map({
        container: 'map-gray',
        style: rasterStyle(-1),
        center: [127.0558, 37.5447],
        zoom: 16.6,
        fadeDuration: 0,
        interactive: false,
        attributionControl: false,
      });
      colorMap.touchZoomRotate.disableRotation();
      colorMap.on('movestart', (event) => {
        if (event.originalEvent) gesture = true;
      });
      colorMap.on('move', requestPaint);
      colorMap.on('moveend', () => {
        const center = colorMap.getCenter();
        emit({ type: 'view', latitude: center.lat, longitude: center.lng, gesture: gesture });
        gesture = false;
        requestPaint();
      });
      colorMap.on('click', (event) => {
        emit({ type: 'tap', latitude: event.lngLat.lat, longitude: event.lngLat.lng });
      });
      let readyCount = 0;
      const mark = () => {
        readyCount += 1;
        if (readyCount < 2 || booted) return;
        booted = true;
        document.getElementById('boot').remove();
        emit({ type: 'ready' });
        if (queued) apply(queued);
        requestPaint();
      };
      colorMap.on('load', mark);
      grayMap.on('load', mark);
      window.addEventListener('resize', () => {
        colorMap.resize();
        grayMap.resize();
        requestPaint();
      });
    }

    setTimeout(() => {
      if (!booted) emit({ type: 'error', message: '지도를 불러오지 못했습니다. 네트워크를 확인해 주세요.' });
    }, 15000);
    boot();
  </script>
</body>
</html>`;
}

export const MAP_HTML = buildMapHtml();
