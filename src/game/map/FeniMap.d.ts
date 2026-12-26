import type { MutableRefObject, ReactElement } from 'react';

export interface FeniMapProps {
  timeOfDay?: 'day' | 'evening' | 'night';
  playerPositionRef?: MutableRefObject<{ x: number; y: number; z: number }>;
  onMapReady?: (payload: unknown) => void;
  onCollisionIndexReady?: (index: {
    resolveCircle: (x: number, z: number, radius?: number) => { x: number; z: number };
  }) => void;
}

export default function FeniMap(props: FeniMapProps): ReactElement;
