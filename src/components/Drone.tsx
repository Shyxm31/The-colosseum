'use client';
import { RefObject, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Light } from '@/data/units';

export default function Drone({ droneRef, light, hidden }: { droneRef: RefObject<THREE.Group | null>; light: Light; hidden: boolean }) {
  const path = useMemo(() => new THREE.CatmullRomCurve3(
    [[14, 5, 8], [3, 9, 14], [-13, 12, 8], [-14, 7, -7], [0, 15, -13], [13, 10, -8]].map(p => new THREE.Vector3(...(p as [number, number, number]))), true), []);
  const rotors = useRef<(THREE.Mesh | null)[]>([]);
  const leds = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const t = useRef(0);
  useFrame(({ clock }, dt) => {
    const d = droneRef.current;
    if (!d) return;
    t.current = (t.current + dt / 35) % 1;
    path.getPointAt(t.current, d.position);
    d.lookAt(path.getPointAt((t.current + 0.01) % 1));
    rotors.current.forEach((m, i) => { if (m) m.rotation.y += dt * 40 * (i % 2 ? 1 : -1); });
    const on = Math.sin(clock.elapsedTime * 8) > 0;
    leds.current.forEach(m => { if (m) m.emissiveIntensity = on ? (light === 'night' ? 5 : 1.5) : 0.2; });
  });
  return (<group ref={droneRef}><group visible={!hidden} scale={1.3}>
    <mesh castShadow><boxGeometry args={[0.6, 0.22, 0.8]} /><meshStandardMaterial color="#e9ecef" metalness={0.5} roughness={0.3} /></mesh>
    {[45, -45].map(a => <mesh key={a} rotation={[0, a * Math.PI / 180, 0]}><boxGeometry args={[1.7, 0.06, 0.1]} /><meshStandardMaterial color="#222222" /></mesh>)}
    {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([x, z], i) => (<group key={i} position={[x, 0.08, z]}>
      <mesh ref={m => { rotors.current[i] = m; }} position={[0, 0.06, 0]}><boxGeometry args={[0.7, 0.015, 0.07]} /><meshStandardMaterial color="#111111" /></mesh>
      <mesh position={[0, -0.1, 0]}><sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial ref={m => { leds.current[i] = m; }} color={z > 0 ? '#22ff66' : '#ff3344'} emissive={z > 0 ? '#22ff66' : '#ff3344'} /></mesh>
    </group>))}
    <group position={[0, -0.22, 0.3]}>
      <mesh><sphereGeometry args={[0.14, 16, 16]} /><meshStandardMaterial color="#1b1e24" /></mesh>
      <mesh position={[0, 0, 0.13]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.06, 0.06, 0.08]} /><meshStandardMaterial color="#3a6ea5" metalness={0.9} roughness={0.1} /></mesh>
    </group>
  </group></group>);
}
