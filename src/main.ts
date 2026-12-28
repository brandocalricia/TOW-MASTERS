import * as THREE from 'three/webgpu';

const renderer = new THREE.WebGPURenderer({ antialias: true });
await renderer.init();
renderer.setSize(innerWidth, innerHeight);
document.getElementById('app')!.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1c26);
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 100);
camera.position.z = 4;
const cube = new THREE.Mesh(new THREE.TorusKnotGeometry(1, 0.3, 160, 24), new THREE.MeshStandardNodeMaterial({ color: 0xff5a1f, roughness: 0.3 }));
scene.add(cube, new THREE.HemisphereLight(0xbfe8ff, 0x203040, 3));
renderer.setAnimationLoop((t) => { cube.rotation.y = t / 1000; renderer.render(scene, camera); });
