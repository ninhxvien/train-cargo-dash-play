import { T } from './materials.mjs';

const directory = new URL('../../assets/model/', import.meta.url);
let pending;
let models;

async function readAsset(name) {
  const response = await fetch(new URL(name, directory));
  if (!response.ok) throw new Error(`Original model asset ${name}: HTTP ${response.status}`);
  return response;
}

function crateRimMaterial(gradient) {
  return new T.ShaderMaterial({
    uniforms: {
      stops: { value: gradient.map(stop => stop.position) },
      palette: { value: gradient.map(stop => new T.Color(...stop.rgb)) }
    },
    vertexShader: `
      varying vec3 lightingNormal;
      void main() {
        lightingNormal = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float stops[8];
      uniform vec3 palette[8];
      varying vec3 lightingNormal;
      void main() {
        float light = max(dot(normalize(lightingNormal), normalize(vec3(-0.32, 0.54, 0.44))), 0.0);
        vec3 tint = palette[0];
        for (int i = 1; i < 8; i++) {
          float weight = clamp((light - stops[i-1]) / max(0.00001, stops[i] - stops[i-1]), 0.0, 1.0);
          tint = mix(tint, palette[i], weight);
        }
        gl_FragColor = vec4(tint, 1.0);
        #include <colorspace_fragment>
      }`,
    toneMapped: false
  });
}

async function loadShard(shard, loadTexture) {
  const [manifest, bytes] = await Promise.all([
    readAsset(shard + '.json').then(response => response.json()),
    readAsset(shard + '.bin').then(response => response.arrayBuffer())
  ]);
  const materials = new Map(await Promise.all(Object.entries(manifest.materials).map(async ([id, data]) => {
    let material;
    if (data.gradient) {
      material = crateRimMaterial(data.gradient);
    } else {
      let map = data.image ? await loadTexture(data.image) : null;
      if (data.repeat) {
        map = map.clone();
        map.repeat.fromArray(data.repeat);
        map.offset.fromArray(data.offset);
        map.needsUpdate = true;
      }
      material = new T.MeshBasicMaterial({ map, color: data.color || '#ffffff', toneMapped: false });
    }
    material.name = data.name;
    return [Number(id), material];
  })));
  const result = new Map();
  for (const [name, spec] of Object.entries(manifest.geometries)) {
    const geometry = new T.BufferGeometry();
    const vertices = new Float32Array(bytes, spec.vertexOffset, spec.vertices * 8);
    const data = new T.InterleavedBuffer(vertices, 8);
    geometry.setAttribute('position', new T.InterleavedBufferAttribute(data, 3, 0));
    geometry.setAttribute('normal', new T.InterleavedBufferAttribute(data, 3, 3));
    geometry.setAttribute('uv', new T.InterleavedBufferAttribute(data, 2, 6));
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(bytes, spec.indexOffset, spec.indices), 1));
    for (const group of spec.groups) geometry.addGroup(group.start, group.count, group.slot);
    geometry.computeBoundingSphere();
    geometry.name = name;
    const slots = spec.materials.map(id => materials.get(id));
    result.set(name, { geometry, material: slots.length === 1 ? slots[0] : slots });
  }
  const rims = Object.fromEntries(Object.entries(manifest.crateRims || {}).map(([kind, id]) => [kind, materials.get(id)]));
  return { parts: result, rims };
}

async function loadModels() {
  const loader = new T.TextureLoader();
  const textures = new Map();
  function loadTexture(image) {
    if (!textures.has(image)) {
      textures.set(image, loader.loadAsync(new URL(image, directory).href).then(texture => {
        texture.colorSpace = T.SRGBColorSpace;
        return texture;
      }));
    }
    return textures.get(image);
  }
  const [snake, extras, crate] = await Promise.all(['snack-meshes', 'snack-extras', 'crate-meshes'].map(file => loadShard(file, loadTexture)));
  return { parts: new Map([...snake.parts, ...extras.parts, ...crate.parts]), rims: crate.rims };
}

export function preloadOriginalModels() {
  if (!pending) {
    pending = loadModels().then(result => { models = result; }).catch(error => {
      pending = undefined;
      throw error;
    });
  }
  return pending;
}

export function originalPart(name) {
  if (!models) throw new Error('Load original models before setting up the board');
  const part = models.parts.get(name);
  if (!part) throw new Error(`Unknown original model part: ${name}`);
  return part;
}

export function originalMesh(name) {
  const { geometry, material } = originalPart(name);
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  return mesh;
}

export function originalCrateMaterials(capacity, kind) {
  return [originalPart('crate' + capacity).material[0], models.rims[kind]];
}
