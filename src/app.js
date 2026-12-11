import { initialCamera, mapGeometry, RouteMap } from './map.js';

const byId = (id) => document.getElementById(id);
const count = new Intl.NumberFormat('es-CO', { useGrouping: 'always' });
const decimal = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });
const play = byId('play');
const slider = byId('step');
const speed = byId('speed');

function start(data, results) {
  const geometry = mapGeometry(data);
  let camera = initialCamera(geometry);
  const maps = {
    astar: new RouteMap(document.querySelector('.astar canvas'), geometry, results.astar, '#51e3bd', '#51e3bd82', pan),
    ucs: new RouteMap(document.querySelector('.ucs canvas'), geometry, results.ucs, '#ffb36f', '#ffb36f78', pan),
  };
  const lastStep = Math.max(results.astar.expanded.length, results.ucs.expanded.length);
  const timeline = byId('step-label');
  let position = lastStep;
  let animation = null;
  let previousFrame = null;

  function setCamera(next) {
    camera = next;
    for (const map of Object.values(maps)) map.setCamera(camera);
  }

  function pan(dx, dy) {
    setCamera({
      ...camera,
      x: Math.max(-11_000, Math.min(11_000, camera.x + dx)),
      y: Math.max(-8500, Math.min(8500, camera.y + dy)),
    });
  }

  function zoom(factor) {
    setCamera({ ...camera, zoom: Math.max(.8, Math.min(4, camera.zoom * factor)) });
  }

  function renderStep(step) {
    for (const [key, map] of Object.entries(maps)) {
      map.setStep(step);
      byId(`${key}-count`).textContent = count.format(map.step);
    }
    slider.value = String(step);
    slider.setAttribute('aria-valuetext', `${count.format(step)} de ${count.format(lastStep)} pasos`);
    timeline.textContent = `${count.format(step)} / ${count.format(lastStep)}`;
  }

  function labelPlayback(isPlaying) {
    byId('play-label').textContent = isPlaying ? 'Pausar' : 'Reproducir';
    byId('play-icon').setAttribute('d', isPlaying ? 'M7 5h4v14H7zm6 0h4v14h-4z' : 'M8 5l12 7-12 7z');
  }

  function pause() {
    if (animation !== null) cancelAnimationFrame(animation);
    animation = null;
    previousFrame = null;
    labelPlayback(false);
  }

  function tick(timestamp) {
    const delta = previousFrame === null ? 0 : Math.min(timestamp - previousFrame, 100);
    previousFrame = timestamp;
    position = Math.min(lastStep, position + delta * (lastStep / 14_000) * Number(speed.value));
    renderStep(Math.floor(position));
    if (position === lastStep) {
      pause();
      byId('map-status').textContent = 'Exploración completa.';
    } else {
      animation = requestAnimationFrame(tick);
    }
  }

  play.addEventListener('click', () => {
    if (animation !== null) {
      pause();
      byId('map-status').textContent = 'Exploración en pausa.';
      return;
    }
    if (position >= lastStep) position = 0;
    renderStep(Math.floor(position));
    labelPlayback(true);
    byId('map-status').textContent = 'Reproduciendo la exploración de ambos algoritmos.';
    animation = requestAnimationFrame(tick);
  });
  slider.addEventListener('input', () => {
    pause();
    position = Number(slider.value);
    renderStep(position);
    byId('map-status').textContent = position === lastStep
      ? 'Exploración completa.'
      : 'Exploración en pausa.';
  });
  byId('reset').addEventListener('click', () => {
    pause();
    position = 0;
    renderStep(position);
    byId('map-status').textContent = 'Ambos algoritmos están en el origen.';
  });
  byId('fit-map').addEventListener('click', () => setCamera(initialCamera(geometry)));
  byId('zoom-in').addEventListener('click', () => zoom(1.35));
  byId('zoom-out').addEventListener('click', () => zoom(1 / 1.35));

  slider.max = String(lastStep);
  renderStep(lastStep);
  for (const control of ['play', 'reset', 'step', 'speed', 'fit-map', 'zoom-in', 'zoom-out']) {
    byId(control).disabled = false;
  }
  byId('map-status').textContent = 'Resultado completo. Pulsa Reproducir para ver la búsqueda desde el origen.';
  setResults(data, results);
}

function setResults(data, results) {
  const { astar, ucs } = results;
  for (const [key, result] of Object.entries(results)) {
    byId(`${key}-distance`).textContent = result.route.length ? `${decimal.format(result.cost / 1000)} km` : 'Sin ruta';
    byId(`${key}-route-size`).textContent = count.format(result.route.length);
    byId(`${key}-expanded`).textContent = count.format(result.expanded.length);
    byId(`${key}-time`).textContent = `${decimal.format(result.medianMs)} ms`;
  }

  if (astar.route.length && ucs.route.length) {
    const reduction = 100 * (1 - astar.expanded.length / ucs.expanded.length);
    if (reduction > 0) {
      byId('result-summary').textContent = `A* exploró ${decimal.format(reduction)} % menos nodos en este recorrido.`;
    }
    const sameCost = Math.abs(astar.cost - ucs.cost) < .01;
    byId('cost-status').textContent = sameCost ? 'Mismo costo final' : 'Costos finales distintos';
    byId('cost-status').hidden = false;
  }
  const day = data.source.timestamp.slice(0, 10).split('-').reverse().join('/');
  byId('snapshot').textContent = `· OpenStreetMap · ${day}`;
}

function showError() {
  byId('map-status').textContent = 'El grafo vial no pudo cargarse. Recarga la página para intentarlo de nuevo.';
}

const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
worker.addEventListener('message', (event) => {
  worker.terminate();
  if (event.data.error) {
    showError();
    return;
  }
  start(event.data.data, event.data.results);
});
worker.addEventListener('error', showError);
