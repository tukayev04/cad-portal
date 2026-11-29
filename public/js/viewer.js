// 3D-просмотр STL, OBJ и STEP
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';

const BACKGROUNDS = [0xf2f4f7, 0x1c2128];

const material = () => new THREE.MeshStandardMaterial({
  color: 0x4a90d9, metalness: 0.1, roughness: 0.6, flatShading: true, side: THREE.DoubleSide,
});

let occtPromise;
// wasm для STEP тяжёлый, поэтому грузится только когда нужен
function loadOcct() {
  occtPromise ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/vendor/occt/occt-import-js.js';
    script.onload = () => window.occtimportjs({ locateFile: (name) => `/vendor/occt/${name}` }).then(resolve, reject);
    script.onerror = () => reject(new Error('Не загрузился модуль STEP'));
    document.head.append(script);
  });
  return occtPromise;
}

async function parseStep(buffer) {
  const occt = await loadOcct();
  const result = occt.ReadStepFile(new Uint8Array(buffer), null);
  if (!result.success) throw new Error('STEP не читается');
  const group = new THREE.Group();
  for (const part of result.meshes) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.attributes.position.array, 3));
    geometry.setIndex(Array.from(part.index.array));
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry, material()));
  }
  return group;
}

async function parse(buffer, format) {
  if (format === 'stl') return new THREE.Mesh(new STLLoader().parse(buffer), material());
  if (format === 'step') return parseStep(buffer);
  const object = new OBJLoader().parse(new TextDecoder().decode(buffer));
  object.traverse((child) => {
    if (child.isMesh) child.material = material();
  });
  return object;
}

function disposeObject(object) {
  object.traverse((child) => {
    child.geometry?.dispose();
    for (const item of [child.material].flat()) item?.dispose();
  });
}

function button(label, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'secondary outline';
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}

export async function initViewer(container, fileUrl, format) {
  const status = document.createElement('p');
  status.className = 'viewer-status';
  status.setAttribute('aria-busy', 'true');
  status.textContent = 'Загружаем модель…';
  container.append(status);

  let renderer;
  let object;
  try {
    const response = await fetch(fileUrl);
    if (!response.ok) throw new Error(`Файл не получен: ${response.status}`);
    object = await parse(await response.arrayBuffer(), format);
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) throw new Error('В файле нет геометрии');
    renderer = new THREE.WebGLRenderer({ antialias: true });

    // центрируем модель и приводим к одному размеру
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    object.position.sub(center);
    const holder = new THREE.Group();
    holder.add(object);
    holder.scale.setScalar(10 / size);
    holder.rotation.x = -Math.PI / 2; // в CAD ось Z смотрит вверх

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BACKGROUNDS[0]);
    scene.add(holder, new THREE.HemisphereLight(0xffffff, 0x444455, 2));
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(8, 7, 10);
    const light = new THREE.DirectionalLight(0xffffff, 1.5);
    camera.add(light);
    scene.add(camera);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    container.append(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.saveState();
    const draw = () => renderer.render(scene, camera);
    controls.addEventListener('change', draw); // рисуем только при изменениях

    const resize = () => {
      const width = container.clientWidth;
      const height = container.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      draw();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    let dark = false;
    const toolbar = document.createElement('div');
    toolbar.className = 'viewer-toolbar';
    toolbar.append(
      button('Сброс вида', () => { controls.reset(); draw(); }),
      button('Каркас', () => {
        holder.traverse((child) => {
          if (child.isMesh) child.material.wireframe = !child.material.wireframe;
        });
        draw();
      }),
      button('Фон', () => {
        dark = !dark;
        scene.background.set(BACKGROUNDS[dark ? 1 : 0]);
        draw();
      }),
    );
    container.after(toolbar);
    status.remove();

    window.addEventListener('pagehide', (event) => {
      if (event.persisted) return; // страница уходит в кеш и может вернуться
      observer.disconnect();
      controls.dispose();
      disposeObject(holder);
      renderer.dispose();
    });
  } catch (error) {
    console.error(error);
    if (object) disposeObject(object);
    renderer?.dispose();
    status.removeAttribute('aria-busy');
    status.textContent = 'Не удалось показать модель: файл повреждён или браузер не поддерживает 3D.';
  }
}
