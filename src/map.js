const METERS_PER_DEGREE = 111_195;
const CENTER_LAT = 3.42;
const CENTER_LON = -76.53;
const EAST_SCALE = METERS_PER_DEGREE * Math.cos(CENTER_LAT * Math.PI / 180);

function project([lat, lon]) {
  return [(lon - CENTER_LON) * EAST_SCALE, (CENTER_LAT - lat) * METERS_PER_DEGREE];
}

function addLine(path, points) {
  for (let index = 0; index < points.length; index++) {
    const [x, y] = points[index];
    if (index === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
}

export function mapGeometry(data) {
  const points = data.nodes.map(project);
  const roads = Array.from({ length: 3 }, () => new Path2D());
  for (const [level, , ...line] of data.roads) {
    addLine(roads[level], line.map((index) => points[index]));
  }

  const rivers = new Path2D();
  for (const line of data.rivers) addLine(rivers, line.map(project));

  return { points, roads, rivers, origin: points[data.origin], goal: points[data.destination] };
}

const LABELS = [
  ['CENTRO', [3.4512, -76.5348]],
  ['SAN FERNANDO', [3.4331, -76.5514]],
  ['EL CANEY', [3.3817, -76.5091]],
  ['CIUDAD JARDÍN', [3.3657, -76.545]],
].map(([name, coords]) => [name, project(coords)]);

const COLORS = {
  grid: '#1d303c',
  roads: ['#314752', '#526470', '#687c87'],
  river: '#426d82',
  marker: '#f1f7f6',
};

export function initialCamera({ origin, goal }) {
  return { x: (origin[0] + goal[0]) / 2, y: (origin[1] + goal[1]) / 2, zoom: 1 };
}

export class RouteMap {
  constructor(canvas, geometry, result, accent, visitColor, move) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.geometry = geometry;
    this.result = result;
    this.accent = accent;
    this.visitColor = visitColor;
    this.camera = initialCamera(geometry);
    this.step = result.expanded.length;
    this.route = new Path2D();
    addLine(this.route, result.route.map((node) => geometry.points[node]));
    this.base = document.createElement('canvas');
    this.visits = document.createElement('canvas');
    this.baseCtx = this.base.getContext('2d');
    this.visitCtx = this.visits.getContext('2d');

    this.bindPan(move);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }

  bindPan(move) {
    let drag = null;
    this.canvas.addEventListener('pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      this.canvas.setPointerCapture(event.pointerId);
      this.canvas.classList.add('dragging');
      drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
    });
    this.canvas.addEventListener('pointermove', (event) => {
      if (!drag || drag.id !== event.pointerId || !this.scale) return;
      move((drag.x - event.clientX) / this.scale, (drag.y - event.clientY) / this.scale);
      drag.x = event.clientX;
      drag.y = event.clientY;
    });
    this.canvas.addEventListener('lostpointercapture', () => {
      drag = null;
      this.canvas.classList.remove('dragging');
    });
  }

  resize() {
    const bounds = this.canvas.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    this.ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = bounds.width;
    this.height = bounds.height;
    for (const canvas of [this.canvas, this.base, this.visits]) {
      canvas.width = Math.round(this.width * this.ratio);
      canvas.height = Math.round(this.height * this.ratio);
    }
    this.refresh();
  }

  setCamera(camera) {
    this.camera = camera;
    if (this.width) this.refresh();
  }

  setStep(step) {
    const visible = Math.min(step, this.result.expanded.length);
    if (visible === this.step) return;
    this.step = visible;
    if (this.width) this.render();
  }

  clear(context) {
    context.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    context.clearRect(0, 0, this.width, this.height);
  }

  world(context) {
    context.translate(this.width / 2, this.height / 2);
    context.scale(this.scale, this.scale);
    context.translate(-this.camera.x, -this.camera.y);
  }

  screen([x, y]) {
    return [
      (x - this.camera.x) * this.scale + this.width / 2,
      (y - this.camera.y) * this.scale + this.height / 2,
    ];
  }

  refresh() {
    this.scale = Math.min(this.width / 6600, this.height / 12_180) * this.camera.zoom;
    this.drawBase();
    this.clear(this.visitCtx);
    this.drawn = 0;
    this.render();
  }

  drawBase() {
    const ctx = this.baseCtx;
    this.clear(ctx);
    ctx.fillStyle = '#101e28';
    ctx.fillRect(0, 0, this.width, this.height);

    const [left, top] = [
      this.camera.x - this.width / (2 * this.scale),
      this.camera.y - this.height / (2 * this.scale),
    ];
    const gridStep = 1000;
    ctx.lineWidth = 1;
    ctx.strokeStyle = COLORS.grid;
    ctx.beginPath();
    for (let x = Math.ceil(left / gridStep) * gridStep; (x - left) * this.scale < this.width; x += gridStep) {
      const px = Math.floor((x - left) * this.scale) + .5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, this.height);
    }
    for (let y = Math.ceil(top / gridStep) * gridStep; (y - top) * this.scale < this.height; y += gridStep) {
      const py = Math.floor((y - top) * this.scale) + .5;
      ctx.moveTo(0, py);
      ctx.lineTo(this.width, py);
    }
    ctx.stroke();

    ctx.save();
    this.world(ctx);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COLORS.river;
    ctx.lineWidth = 2.1 / this.scale;
    ctx.stroke(this.geometry.rivers);
    for (const [level, road] of this.geometry.roads.entries()) {
      ctx.strokeStyle = COLORS.roads[level];
      ctx.lineWidth = [0.72, 1.05, 1.38][level] / this.scale;
      ctx.stroke(road);
    }
    ctx.restore();

    ctx.font = '650 10px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#111f28';
    ctx.lineWidth = 3;
    ctx.fillStyle = '#afc2ca';
    for (const [label, point] of LABELS) {
      const [x, y] = this.screen(point);
      if (x < 48 || x > this.width - 48 || y < 24 || y > this.height - 24) continue;
      ctx.strokeText(label, x, y);
      ctx.fillText(label, x, y);
    }
    this.drawScale(ctx);
  }

  drawScale(ctx) {
    const meters = this.scale < .03 ? 2000 : this.scale < .09 ? 1000 : 500;
    const x = 13;
    const y = this.height - 14;
    const length = meters * this.scale;
    ctx.fillStyle = '#101e28e8';
    ctx.fillRect(x - 5, y - 16, length + 15, 23);
    ctx.strokeStyle = '#adc3cb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y);
    ctx.lineTo(x + length, y);
    ctx.lineTo(x + length, y - 4);
    ctx.stroke();
    ctx.font = '10px system-ui';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#d8e5e9';
    ctx.fillText(meters < 1000 ? '500 m' : `${meters / 1000} km`, x, y - 8);
  }

  drawVisits() {
    if (this.drawn > this.step) {
      this.clear(this.visitCtx);
      this.drawn = 0;
    }
    const ctx = this.visitCtx;
    const size = this.camera.zoom > 1.5 ? 2.6 : 1.65;
    ctx.fillStyle = this.visitColor;
    for (; this.drawn < this.step; this.drawn++) {
      const point = this.geometry.points[this.result.expanded[this.drawn]];
      const [x, y] = this.screen(point);
      ctx.fillRect(x - size / 2, y - size / 2, size, size);
    }
  }

  render() {
    const ctx = this.ctx;
    this.drawVisits();
    this.clear(ctx);
    ctx.drawImage(this.base, 0, 0, this.width, this.height);
    ctx.drawImage(this.visits, 0, 0, this.width, this.height);

    if (this.step === this.result.expanded.length && this.result.route.length > 0) {
      ctx.save();
      this.world(ctx);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6 / this.scale;
      ctx.strokeStyle = '#0c1720';
      ctx.stroke(this.route);
      ctx.lineWidth = 3 / this.scale;
      ctx.strokeStyle = '#eff7fa';
      ctx.stroke(this.route);
      ctx.restore();
    } else if (this.step > 0) {
      const [x, y] = this.screen(this.geometry.points[this.result.expanded[this.step - 1]]);
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, 2 * Math.PI);
      ctx.fillStyle = this.accent;
      ctx.fill();
    }

    this.mark(this.geometry.origin, 'Terminal', false);
    this.mark(this.geometry.goal, 'Univalle', true);
  }

  mark(point, name, isGoal) {
    const ctx = this.ctx;
    const [x, y] = this.screen(point);
    const size = 5.5;
    ctx.beginPath();
    if (isGoal) ctx.rect(x - size, y - size, 2 * size, 2 * size);
    else ctx.arc(x, y, size, 0, 2 * Math.PI);
    ctx.fillStyle = COLORS.marker;
    ctx.fill();
    ctx.strokeStyle = '#0d1920';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.font = '650 12px system-ui';
    ctx.textBaseline = 'middle';
    ctx.textAlign = x > this.width - 76 ? 'right' : 'left';
    const labelX = x + (ctx.textAlign === 'left' ? 10 : -10);
    ctx.lineWidth = 3.8;
    ctx.strokeText(name, labelX, y);
    ctx.fillText(name, labelX, y);
  }
}
