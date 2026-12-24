export type PolityStatus = 'sovereign' | 'empire' | 'colony' | 'vassal' | 'disputed' | 'unknown';

export interface PolityProperties {
  id: string;
  name: string;
  start_year: number;
  end_year: number;
  status: PolityStatus | string;
  color: string;
  description?: string;
  source_subject?: string;
  source_partof?: string;
  abbrev?: string;
}

export interface PolityFeature {
  type: 'Feature';
  geometry: GeoJSON.Geometry | null;
  properties: PolityProperties;
}

export interface PolityCollection {
  type: 'FeatureCollection';
  metadata?: {
    year: number;
    source: string;
    source_file: string;
    feature_count: number;
  };
  features: PolityFeature[];
}

export interface ManifestSnapshot {
  year: number;
  file: string;
  source_file: string;
  feature_count: number;
}

export interface Manifest {
  name: string;
  source: string;
  attribution: string;
  generated_at: string;
  snapshots: ManifestSnapshot[];
  errors?: { year: number; error: string }[];
}

export type ProjectionMode = 'globe' | 'flat';
