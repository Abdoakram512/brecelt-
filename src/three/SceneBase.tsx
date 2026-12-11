import { ContactShadows, Environment, Lightformer } from '@react-three/drei';

/**
 * Daylight product lighting shared by every 3D view: a soft environment built from
 * local light-formers (no HDR download), one key light, and a soft contact shadow.
 */
export function SceneBase({
  shadowY = -2.9,
  shadowScale = 9,
  shadowOpacity = 0.32,
  shadowFrames = 1,
}: {
  shadowY?: number;
  shadowScale?: number;
  shadowOpacity?: number;
  /** 1 = render the shadow once (static model); Infinity = follow a moving model. */
  shadowFrames?: number;
}) {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3.5, 6, 7]} intensity={1.6} color="#fff6e8" />
      <Environment resolution={128} frames={1}>
        <color attach="background" args={['#f4f1ea']} />
        <Lightformer form="rect" intensity={2.2} color="#fffaf0" position={[0, 5, 4]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#e9f6f4" position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={0.8} color="#fff1dc" position={[6, 0, 1]} rotation-y={-Math.PI / 2} scale={[8, 4, 1]} />
        <Lightformer form="circle" intensity={0.6} color="#ffffff" position={[0, -4, 3]} scale={3} />
      </Environment>
      <ContactShadows position={[0, shadowY, 0]} scale={shadowScale} blur={2.6} far={4} opacity={shadowOpacity} color="#1B2A4A" frames={shadowFrames} resolution={512} />
    </>
  );
}
