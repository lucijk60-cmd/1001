import type { MutableRefObject, ReactElement } from 'react';

export interface FeniLandmark {
  id: string;
  name: string;
  kind: 'hospital' | 'school' | 'mosque' | 'worship' | 'market' | 'transit' | 'police';
  x: number;
  z: number;
}

export interface FeniMapStats {
  sourceLabel: string;
  attribution: string;
  totalFeatures: number;
  buildings: number;
  measuredHeights: number;
  estimatedHeights: number;
  roads: number;
  bridges: number;
  water: number;
  waterways: number;
  landuse: number;
  vegetation: number;
  parks: number;
  landmarks: number;
  hasOsmData: boolean;
}

export interface FeniMapReadyPayload {
  stats: FeniMapStats | null;
  dem: {
    hasDemData: boolean;
    sourceLabel: string;
    minElevationM: number;
    maxElevationM: number;
  };
  landmarks: FeniLandmark[];
  lampPositions: Array<{ x: number; y: number; z: number }>;
  abandonedAnchors: Array<{ x: number; z: number; y?: number }>;
}

export interface FeniMapProps {
  timeOfDay?: 'day' | 'foggy_dawn' | 'evening' | 'night' | 'storm';
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  viewMode?: 'aerial' | 'walk';
  customGeoJson?: { raw: unknown; label: string } | null;
  customDem?: {
    hasDemData: boolean;
    sourceLabel: string;
    width: number;
    height: number;
    minElevationM: number;
    maxElevationM: number;
    sampleElevation: (x: number, z: number) => number;
  } | null;
  playerPositionRef?: MutableRefObject<{ x: number; y: number; z: number }>;
  onMapReady?: (payload: FeniMapReadyPayload) => void;
  onCollisionIndexReady?: (index: {
    resolveCircle: (x: number, z: number, radius?: number) => { x: number; z: number };
  }) => void;
}

export default function FeniMap(props: FeniMapProps): ReactElement;
