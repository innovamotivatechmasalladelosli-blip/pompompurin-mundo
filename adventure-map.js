const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawMapHouse(ctx, x, y, size, tint = '#b77858') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(78, 74, 58, .14)';
  ctx.beginPath();
  ctx.ellipse(1, size * .55, size * .8, size * .3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f1dfba';
  ctx.fillRect(-size * .52, -size * .12, size * 1.04, size * .62);
  ctx.fillStyle = tint;
  ctx.strokeStyle = 'rgba(110, 81, 61, .38)';
  ctx.lineWidth = .7;
  ctx.beginPath();
  ctx.moveTo(-size * .68, 0);
  ctx.lineTo(0, -size * .62);
  ctx.lineTo(size * .68, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#87765e';
  ctx.fillRect(-size * .12, size * .16, size * .24, size * .34);
  ctx.restore();
}

function drawPlayer(ctx, point, heading, size) {
  ctx.save();
  ctx.translate(point.x, point.y);
  ctx.fillStyle = 'rgba(57, 60, 47, .2)';
  ctx.beginPath();
  ctx.ellipse(0, size * .58, size * .72, size * .34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(-heading);
  ctx.fillStyle = '#efc65e';
  ctx.beginPath();
  ctx.ellipse(-size * .45, -size * .12, size * .28, size * .46, -.3, 0, Math.PI * 2);
  ctx.ellipse(size * .45, -size * .12, size * .28, size * .46, .3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8bb4f';
  ctx.beginPath();
  ctx.ellipse(0, size * .36, size * .58, size * .54, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4d778';
  ctx.beginPath();
  ctx.ellipse(0, -size * .12, size * .72, size * .68, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#493b31';
  ctx.beginPath();
  ctx.arc(-size * .25, -size * .14, Math.max(1, size * .075), 0, Math.PI * 2);
  ctx.arc(size * .25, -size * .14, Math.max(1, size * .075), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0bf';
  ctx.beginPath();
  ctx.ellipse(0, size * .08, size * .24, size * .14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#574238';
  ctx.beginPath();
  ctx.ellipse(0, -size * .69, size * .47, size * .2, -.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-size * .08, -size * .79, size * .39, size * .16, -.08, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.font = `700 ${Math.max(9, size * .74)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = 'Tú';
  const width = ctx.measureText(label).width + 10;
  roundedRect(ctx, point.x - width / 2, point.y + size * .78, width, 16, 7);
  ctx.fillStyle = 'rgba(255, 249, 228, .94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(138, 112, 64, .32)';
  ctx.lineWidth = .8;
  ctx.stroke();
  ctx.fillStyle = '#574b39';
  ctx.fillText(label, point.x, point.y + size * .78 + 8);
  ctx.restore();
}

function drawDestination(ctx, destination, playerPoint, label, size, inset) {
  const distance = Math.hypot(destination.x - playerPoint.x, destination.y - playerPoint.y);
  if (distance > 14) {
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(164, 116, 54, .56)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(playerPoint.x, playerPoint.y);
    ctx.lineTo(destination.x, destination.y);
    ctx.stroke();
    ctx.restore();
  }

  const pulse = .5 + .5 * Math.sin(performance.now() / 480);
  ctx.save();
  ctx.fillStyle = `rgba(190, 128, 51, ${.12 + pulse * .1})`;
  ctx.beginPath();
  ctx.arc(destination.x, destination.y, 12 + pulse * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b66e38';
  ctx.strokeStyle = '#fff8e6';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(destination.x, destination.y, 6.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff4d8';
  ctx.beginPath();
  ctx.arc(destination.x, destination.y, 1.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 10px system-ui, sans-serif';
  const text = label || 'Destino del encargo';
  const bubbleWidth = Math.min(size - inset * 2 - 8, Math.max(82, ctx.measureText(text).width + 22));
  const bubbleHeight = 24;
  let bubbleX = clamp(destination.x - bubbleWidth / 2, inset + 4, size - inset - bubbleWidth - 4);
  let bubbleY = destination.y - 34;
  if (bubbleY < inset + 3) bubbleY = destination.y + 15;
  bubbleY = clamp(bubbleY, inset + 2, size - inset - bubbleHeight - 2);
  roundedRect(ctx, bubbleX, bubbleY, bubbleWidth, bubbleHeight, 8);
  ctx.fillStyle = 'rgba(255, 249, 231, .97)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(169, 111, 51, .64)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#5b4b38';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bubbleX + bubbleWidth / 2, bubbleY + bubbleHeight / 2, bubbleWidth - 12);
  ctx.restore();
}

function featureMarkerKind(feature) {
  const kind = String(feature?.kind || '').toLowerCase();
  if (kind === 'shop' || kind === 'food-vendor' || kind === 'store' || kind.includes('shop')) return 'store';
  if (kind === 'home' || kind === 'house' || kind === 'settlement') return 'home';
  if (kind === 'water-source' || kind === 'water' || kind === 'service' || kind === 'services') return 'water';
  if (kind === 'mountain-mine' || kind === 'mountain_mine') return 'mountain-mine';
  if (kind === 'mine' || kind === 'mining-site' || kind === 'mining_site') return 'mine';
  if (kind === 'cave') return 'cave';
  if (kind.includes('quest') || kind.includes('mission')) return 'quest';
  return null;
}

function drawMapFeature(ctx, feature, kind, size) {
  const x = Number(feature.x); const y = Number(feature.z);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  const radius = size < 280 ? 3.8 : 4.6;
  const colors = {
    store: '#bd7558', home: '#8f7863', water: '#4e9da5', mine: '#657b78',
    'mountain-mine': '#566b80', cave: '#55566f', quest: '#b66e38'
  };
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(63, 70, 58, .18)';
  ctx.beginPath(); ctx.ellipse(0, radius * .72, radius * .95, radius * .38, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = colors[kind];
  ctx.strokeStyle = '#fff6df'; ctx.lineWidth = 1.25;
  if (kind === 'home') {
    ctx.beginPath(); ctx.moveTo(-radius, 0); ctx.lineTo(0, -radius * .95); ctx.lineTo(radius, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f3dfb1'; ctx.fillRect(-radius * .58, 0, radius * 1.16, radius * .72);
  } else if (kind === 'store') {
    roundedRect(ctx, -radius, -radius * .52, radius * 2, radius * 1.38, 1.5); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f7dfad'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-radius * .82, -radius * .48); ctx.lineTo(radius * .82, -radius * .48); ctx.moveTo(-radius * .45, -radius * .48); ctx.lineTo(-radius * .45, radius * .08); ctx.moveTo(0, -radius * .48); ctx.lineTo(0, radius * .08); ctx.moveTo(radius * .45, -radius * .48); ctx.lineTo(radius * .45, radius * .08); ctx.stroke();
  } else if (kind === 'water') {
    ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e6f5df'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-radius * .65, 0); ctx.quadraticCurveTo(-radius * .3, -radius * .45, 0, 0); ctx.quadraticCurveTo(radius * .3, radius * .45, radius * .65, 0); ctx.stroke();
  } else if (kind === 'mountain-mine') {
    ctx.beginPath(); ctx.moveTo(-radius * 1.15, radius * .65); ctx.lineTo(-radius * .28, -radius * .9); ctx.lineTo(radius * .08, -.05); ctx.lineTo(radius * .46, -radius * .58); ctx.lineTo(radius * 1.15, radius * .65); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'mine') {
    ctx.rotate(Math.PI / 4); ctx.fillRect(-radius * .7, -radius * .7, radius * 1.4, radius * 1.4); ctx.strokeRect(-radius * .7, -radius * .7, radius * 1.4, radius * 1.4);
    ctx.fillStyle = '#e8d5ab'; ctx.beginPath(); ctx.arc(0, 0, radius * .32, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cave') {
    ctx.beginPath(); ctx.arc(0, radius * .22, radius * .9, Math.PI, 0); ctx.lineTo(radius * .9, radius * .72); ctx.lineTo(-radius * .9, radius * .72); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#efe2c4'; ctx.beginPath(); ctx.arc(0, radius * .25, radius * .38, Math.PI, 0); ctx.lineTo(radius * .38, radius * .72); ctx.lineTo(-radius * .38, radius * .72); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) { const angle = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? radius * .42 : radius; const px = Math.cos(angle) * r; const py = Math.sin(angle) * r; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawFeatureLegend(ctx, size, inset) {
  if (size < 300) return;
  const entries = [['store', 'Tienda'], ['home', 'Casa'], ['water', 'Agua'], ['mine', 'Mina'], ['cave', 'Cueva'], ['quest', 'Encargo']];
  const columns = 3; const cellWidth = 58; const cellHeight = 17;
  const width = columns * cellWidth + 10; const height = cellHeight * 2 + 8;
  const x = inset + 5; const y = size - inset - height - 5;
  roundedRect(ctx, x, y, width, height, 6); ctx.fillStyle = 'rgba(255, 249, 231, .88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(138, 112, 64, .24)'; ctx.lineWidth = .7; ctx.stroke();
  ctx.font = '600 8px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  entries.forEach(([kind, label], index) => {
    const cellX = x + 6 + (index % columns) * cellWidth; const cellY = y + 5 + Math.floor(index / columns) * cellHeight;
    drawMapFeature(ctx, { x: cellX + 4, z: cellY + 3 }, kind, size < 360 ? 220 : 300);
    ctx.fillStyle = '#5b4b38'; ctx.fillText(label, cellX + 11, cellY + 3);
  });
}

export function drawAdventureMap(canvas, map, adventureLocation, mapStatus) {
  if (!canvas || !map?.player) return;
  const rect = canvas.getBoundingClientRect();
  const size = Math.max(180, Math.min(rect.width || 420, rect.height || rect.width || 420));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#b9aa8c';
  ctx.fillRect(0, 0, size, size);
  roundedRect(ctx, 4, 4, size - 8, size - 8, 15);
  ctx.fillStyle = '#f4edda';
  ctx.fill();

  const inset = size < 280 ? 12 : 17;
  const bounds = map.bounds || { minX: -210, maxX: 210, minZ: -210, maxZ: 210 };
  const minX = Number(bounds.minX); const maxX = Number(bounds.maxX);
  const minZ = Number(bounds.minZ); const maxZ = Number(bounds.maxZ);
  const span = Math.max(1, maxX - minX, maxZ - minZ) * 1.04;
  const scale = (size - inset * 2) / span;
  const centerX = (minX + maxX) * .5; const centerZ = (minZ + maxZ) * .5;
  const point = (x, z) => ({ x: size * .5 + (x - centerX) * scale, y: size * .5 + (z - centerZ) * scale });

  ctx.save();
  roundedRect(ctx, inset, inset, size - inset * 2, size - inset * 2, 9);
  ctx.clip();
  const meadow = ctx.createLinearGradient(inset, inset, size - inset, size - inset);
  meadow.addColorStop(0, '#dce4ce');
  meadow.addColorStop(.52, '#d3dfc7');
  meadow.addColorStop(1, '#e1e2c8');
  ctx.fillStyle = meadow;
  ctx.fillRect(inset, inset, size - inset * 2, size - inset * 2);

  for (let i = 0; i < 76; i += 1) {
    const x = inset + ((i * 83 + 17) % Math.max(1, size - inset * 2));
    const y = inset + ((i * 137 + 31) % Math.max(1, size - inset * 2));
    const rx = 4 + (i % 5) * 2.5;
    const ry = 2.5 + (i % 4) * 1.6;
    ctx.globalAlpha = .07 + (i % 3) * .018;
    ctx.fillStyle = ['#95ad8e', '#f1d9a4', '#a8b99b', '#c2c89c'][i % 4];
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (i % 7) * .31, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  (map.mountains || []).forEach((mountain, index) => {
    const p = point(mountain.x, mountain.z);
    const base = Math.max(7, (mountain.hillRadius || mountain.radius * 1.65) * scale * .94);
    const baseY = base * .67;
    ctx.fillStyle = index % 3 === 0 ? 'rgba(112, 132, 125, .26)' : 'rgba(133, 145, 129, .22)';
    ctx.strokeStyle = 'rgba(89, 111, 105, .18)';
    ctx.lineWidth = .8;
    ctx.beginPath();
    for (let step = 0; step <= 12; step += 1) {
      const angle = step / 12 * Math.PI * 2;
      const wobble = 1 + .08 * Math.sin(angle * 3 + index) + .045 * Math.cos(angle * 5 - index * .7);
      const x = p.x + Math.cos(angle) * base * wobble;
      const y = p.y + Math.sin(angle) * baseY * wobble;
      if (step === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();

    const peak = Math.max(4, mountain.radius * scale * .94);
    ctx.fillStyle = index % 3 === 0 ? 'rgba(99, 120, 128, .62)' : 'rgba(123, 138, 137, .56)';
    ctx.beginPath();
    ctx.moveTo(p.x - peak * .76, p.y + peak * .35);
    ctx.lineTo(p.x - peak * .18, p.y - peak * .86);
    ctx.lineTo(p.x + peak * .04, p.y - peak * .28);
    ctx.lineTo(p.x + peak * .39, p.y - peak * .62);
    ctx.lineTo(p.x + peak * .83, p.y + peak * .38);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(247, 240, 216, .7)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x - peak * .17, p.y - peak * .65);
    ctx.lineTo(p.x + peak * .02, p.y - peak * .2);
    ctx.lineTo(p.x - peak * .2, p.y - peak * .15);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(236, 227, 199, .35)'; ctx.lineWidth = .7;
    ctx.beginPath(); ctx.ellipse(p.x, p.y + baseY * .16, base * .64, baseY * .45, 0, .12, Math.PI - .12); ctx.stroke();
  });

  (map.lakes || []).forEach((lake, index) => {
    const p = point(lake.x, lake.z);
    const rx = Math.max(4, lake.rx * scale);
    const ry = Math.max(3, lake.rz * scale);
    ctx.fillStyle = 'rgba(87, 148, 158, .32)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 1.8, rx * 1.13, ry * 1.15, -.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#82bac0'; ctx.strokeStyle = 'rgba(70, 129, 139, .6)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let step = 0; step <= 24; step += 1) {
      const angle = step / 24 * Math.PI * 2;
      const wobble = 1 + .055 * Math.sin(angle * 3 + index) + .035 * Math.cos(angle * 5 - index);
      const x = p.x + Math.cos(angle) * rx * wobble;
      const y = p.y + Math.sin(angle) * ry * wobble;
      if (step === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(233, 246, 226, .53)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(p.x - rx * .12, p.y - ry * .1, rx * .62, ry * .58, -.22, .2, Math.PI * .92); ctx.stroke();
  });

  const discoveredIds = new Set(map.discoveredPlaces || []);
  const placesById = new Map((map.places || []).map(place => [place.id, place]));
  const targetPlaceId = map.target?.placeId || '';
  const roadLeadsToVisiblePlace = road => {
    const horizontal = road.width >= road.depth;
    return (map.places || []).some(place => {
      if (!discoveredIds.has(place.id) && place.id !== targetPlaceId) return false;
      if (place.id === 'aldea') return false;
      const connectsHorizontally = horizontal && Math.abs(road.z - place.z) < 3 && Math.sign(road.x) === Math.sign(place.x);
      const connectsVertically = !horizontal && Math.abs(road.x - place.x) < 3;
      const edgeConnector = Math.abs(Math.abs(road.x) - 108) < 2 && Math.abs(road.z - place.z) < 45 && Math.sign(road.x) === Math.sign(place.x);
      return connectsHorizontally || connectsVertically || edgeConnector;
    });
  };
  const visibleRoads = (map.roads || []).filter(road =>
    (Math.abs(road.x) < 2 && road.width < 8 && road.depth > 30) ||
    (Math.abs(road.z + 1) < 2 && road.depth < 8 && road.width > 50) ||
    (Math.abs(road.x) > 120 && road.width > 30 && road.depth < 8 && roadLeadsToVisiblePlace(road))
  );
  visibleRoads.forEach(road => {
    const p = point(road.x, road.z);
    const horizontal = road.width >= road.depth;
    const length = Math.max(1.2, Math.max(road.width, road.depth) * scale);
    const thickness = Math.max(2.2, Math.min(road.width, road.depth) * scale);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(horizontal ? p.x - length / 2 : p.x, horizontal ? p.y : p.y - length / 2);
    ctx.lineTo(horizontal ? p.x + length / 2 : p.x, horizontal ? p.y : p.y + length / 2);
    ctx.strokeStyle = 'rgba(154, 130, 99, .17)';
    ctx.lineWidth = thickness + 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(238, 220, 184, .72)';
    ctx.lineWidth = thickness;
    ctx.stroke();
  });

  (map.trails || []).forEach(trail => {
    const points = trail.points || [];
    if (points.length < 2) return;
    ctx.beginPath();
    points.forEach((entry, index) => {
      const p = point(entry.x, entry.z);
      if (index === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = 'rgba(128, 116, 84, .28)'; ctx.lineWidth = Math.max(.8, 1.1 * scale); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.strokeStyle = 'rgba(244, 228, 194, .78)'; ctx.lineWidth = Math.max(.5, .65 * scale); ctx.stroke();
  });

  const paintVillage = (x, z, seed = 0, count = 5) => {
    const center = point(x, z);
    ctx.fillStyle = 'rgba(196, 171, 118, .18)';
    ctx.beginPath(); ctx.ellipse(center.x, center.y, 12, 8, -.16, 0, Math.PI * 2); ctx.fill();
    const offsets = [[-7, -3], [0, -6], [7, -2], [-3, 3], [5, 4], [10, 5]];
    for (let i = 0; i < count; i += 1) {
      const [dx, dy] = offsets[(i + seed) % offsets.length];
      const colors = ['#bf805d', '#a66f5a', '#d19b68', '#9c7660'];
      drawMapHouse(ctx, center.x + dx, center.y + dy, size < 280 ? 4.3 : 5.2, colors[(i + seed) % colors.length]);
    }
  };
  paintVillage(0, -1, 0, 6);
  (map.settlements || []).forEach((settlement, index) => paintVillage(settlement.x, settlement.z, index + 1, 4));

  const featureKinds = new Map();
  (map.features || []).forEach(feature => {
    const kind = featureMarkerKind(feature);
    if (!kind) return;
    const markerPoint = point(Number(feature.x), Number(feature.z));
    if (!Number.isFinite(markerPoint.x) || !Number.isFinite(markerPoint.y)) return;
    featureKinds.set(feature, kind);
  });
  featureKinds.forEach((kind, feature) => {
    const markerPoint = point(Number(feature.x), Number(feature.z));
    drawMapFeature(ctx, { x: markerPoint.x, z: markerPoint.y }, kind, size);
  });
  drawFeatureLegend(ctx, size, inset);

  const playerPoint = point(map.player.x, map.player.z);
  if (map.target) {
    const destination = point(map.target.x, map.target.z);
    drawDestination(ctx, destination, playerPoint, map.target.label, size, inset);
    if (adventureLocation) adventureLocation.textContent = map.target.label;
  } else if (adventureLocation) {
    adventureLocation.textContent = map.quest?.accepted ? 'Sin destino fijo · explora a tu ritmo' : 'Sin destino · acepta un encargo';
  }
  drawPlayer(ctx, playerPoint, Number(map.player.rotation) || 0, size < 280 ? 10 : 13);
  ctx.restore();

  ctx.strokeStyle = 'rgba(108, 102, 79, .38)';
  ctx.lineWidth = 1;
  roundedRect(ctx, inset, inset, size - inset * 2, size - inset * 2, 9);
  ctx.stroke();
  if (mapStatus) {
    mapStatus.textContent = map.target
      ? `Pompompurin está aquí · destino: ${map.target.label}`
      : map.quest?.accepted ? 'Pompompurin está aquí · este encargo no requiere un lugar específico.' : 'Pompompurin está aquí · acepta una misión para activar su destino.';
  }
}
