export type VerificationCategory =
  | "verified_architectural"
  | "verified_geographic"
  | "estimated_geometry"
  | "unmapped";

export type BuildingCategory =
  | "academic"
  | "research"
  | "hostel"
  | "dining"
  | "administrative"
  | "library"
  | "residential"
  | "student_facility"
  | "sports"
  | "school"
  | "medical"
  | "worship"
  | "utility"
  | "gate"
  | "monument"
  | "landmark"
  | "nature"
  | "water"
  | "surroundings";

export interface LicensedPhoto {
  title: string;
  thumb_url: string;
  url: string;
  description_url: string;
  license: string;
  artist: string;
  date: string;
}

export interface BuildingProperties {
  id: string;
  osm_id: string;
  name: string;
  alt_names: string[];
  name_source: string;
  category: BuildingCategory;
  zone: string;
  is_campus: boolean;
  hero_landmark: boolean;
  centroid_lat: number;
  centroid_lon: number;
  utm_easting: number;
  utm_northing: number;
  local_x: number;
  local_z: number;
  footprint_area_m2: number;
  has_courtyard: boolean;
  courtyard_count: number;
  levels: number;
  levels_verified: boolean;
  height_m: number;
  height_source: string;
  height_assumption: string;
  roof_shape: string;
  roof_verified: boolean;
  architectural_style: string;
  facade_color: string;
  accent_color: string;
  roof_color: string;
  verification_category: VerificationCategory;
  confidence_score: number;
  official_map_grid: string | null;
  description: string | null;
  photo: LicensedPhoto | null;
  source_url: string;
  source_date: string;
}

export interface BuildingFeature {
  type: "Feature";
  id: string;
  properties: BuildingProperties;
  geometry: {
    type: "Polygon";
    coordinates: number[][][];
  };
}

export interface SurroundingsFeature {
  type: "Feature";
  id: string;
  properties: {
    id: string;
    height_m: number;
    levels: number;
  };
  geometry: {
    type: "Polygon";
    coordinates: number[][][];
  };
}

export interface RoadProperties {
  id: string;
  osm_id: string;
  name: string | null;
  highway: string;
  is_major_avenue: boolean;
  is_roundabout: boolean;
  is_pedestrian: boolean;
  is_bridge: boolean;
  is_campus: boolean;
  width_m: number;
  length_m: number;
  surface: string;
  oneway: boolean;
  verification_category: VerificationCategory;
  confidence_score: number;
  source_url: string;
  source_date: string;
}

export interface RoadFeature {
  type: "Feature";
  id: string;
  properties: RoadProperties;
  geometry: {
    type: "LineString";
    coordinates: number[][];
  };
}

export interface WaterFeature {
  type: "Feature";
  id: string;
  properties: {
    id: string;
    osm_id: string;
    name: string;
    water_type: string;
    area_m2?: number;
    has_island?: boolean;
    verification_category: VerificationCategory;
    confidence_score: number;
    source_url: string;
    source_date: string;
  };
  geometry:
    | { type: "Polygon"; coordinates: number[][][] }
    | { type: "LineString"; coordinates: number[][] };
}

export interface VegetationFeature {
  type: "Feature";
  id: string;
  properties: {
    id: string;
    osm_id: string;
    name: string;
    vegetation_type:
      | "woodland"
      | "wetland"
      | "orchard_neem"
      | "orchard_coconut"
      | "sports_turf"
      | "sports_court"
      | "athletics_track"
      | "lawn";
    sport?: string | null;
    trees?: string | null;
    area_m2: number;
    verification_category: VerificationCategory;
    confidence_score: number;
    source_url: string;
    source_date: string;
  };
  geometry: {
    type: "Polygon";
    coordinates: number[][][];
  };
}

export interface BoundaryFeature {
  type: "Feature";
  id: string;
  properties: {
    id: string;
    name: string;
    feature_type: "campus_boundary" | "functional_zone";
    zone_key?: "academic_zone" | "hostel_zone" | "residential_zone";
    area_m2?: number;
    area_km2?: number;
    area_acres?: number;
    perimeter_m?: number;
    bbox?: [number, number, number, number];
    verification_category: VerificationCategory;
    confidence_score: number;
    source_url: string;
    source_date: string;
  };
  geometry: {
    type: "Polygon";
    coordinates: number[][][];
  };
}

export interface LandmarkFeature {
  type: "Feature";
  id: string;
  properties: {
    id: string;
    osm_id: string;
    name: string;
    alt_names?: string[];
    category: string;
    zone: string;
    centroid_lat?: number;
    centroid_lon?: number;
    utm_easting?: number;
    utm_northing?: number;
    local_x?: number;
    local_z?: number;
    official_map_grid?: string | null;
    description?: string | null;
    photo?: LicensedPhoto | null;
    verification_category: VerificationCategory;
    confidence_score: number;
    source_url: string;
    source_date: string;
  };
  geometry:
    | { type: "Point"; coordinates: [number, number] }
    | { type: "Polygon"; coordinates: number[][][] };
}

export interface CatalogItem {
  id: string;
  type: "building" | "landmark" | "unmapped_disclosure";
  osm_id: string | null;
  name: string;
  alt_names: string[];
  category: BuildingCategory;
  zone: string;
  hero_landmark: boolean;
  lat: number;
  lon: number;
  utm_easting: number;
  utm_northing: number;
  local_x: number;
  local_z: number;
  footprint_area_m2: number | null;
  levels: number | null;
  levels_verified: boolean;
  height_m: number | null;
  height_source: string;
  height_assumption: string | null;
  roof_shape: string | null;
  roof_verified: boolean;
  architectural_style: string;
  verification_category: VerificationCategory;
  confidence_score: number;
  official_map_grid: string | null;
  description: string | null;
  photo: LicensedPhoto | null;
  source_url: string;
  source_date: string;
  nearest_graph_node: number;
  graph_snap_distance_m: number;
}

export interface CatalogDataset {
  generated_on: string;
  crs: string;
  projected_crs: string;
  local_origin_utm: { easting: number; northing: number };
  local_origin_wgs84: { lon: number; lat: number };
  stats: {
    total_campus_buildings: number;
    named_catalog_entries: number;
    verified_architectural: number;
    verified_geographic: number;
    estimated_geometry: number;
    unmapped_disclosures: number;
  };
  items: CatalogItem[];
}

export interface RoutingGraphData {
  generated_on: string;
  projected_crs: string;
  local_origin_utm: { easting: number; northing: number };
  disclaimer: string;
  nodes: [number, number, number, number][]; // [local_x, local_z, lon, lat]
  edges: [number, number, string, string][][]; // [to_idx, length_m, road_name, highway]
}

export interface CampusDatasets {
  boundary: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: BoundaryFeature[] };
  buildings: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: BuildingFeature[] };
  surroundings: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: SurroundingsFeature[] };
  roads: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: RoadFeature[] };
  landmarks: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: LandmarkFeature[] };
  vegetation: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: VegetationFeature[] };
  water: { type: "FeatureCollection"; metadata: Record<string, unknown>; features: WaterFeature[] };
  catalog: CatalogDataset;
  routingGraph: RoutingGraphData;
}

export type RenderMode = "realistic" | "footprints" | "confidence";
export type BasemapMode = "none" | "carto_map" | "sentinel2";
export type CameraMode = "aerial" | "human";
export type LightingPreset = "daylight" | "evening" | "night";
export type WeatherMode = "clear" | "rain" | "snow" | "hailstorm";

export interface LayerVisibility {
  renderMode: RenderMode;
  basemap: BasemapMode;
  lighting: LightingPreset;
  weather: WeatherMode;
  roads: boolean;
  vegetation: boolean;
  water: boolean;
  surroundings: boolean;
  academicZone: boolean;
  hostelZone: boolean;
  residentialZone: boolean;
  labels: boolean;
  transparentBuildings: boolean;
}

export interface CinematicState {
  active: boolean;
  playing: boolean;
  loop: boolean;
  elapsed: number;
  duration: number;
  chapterTitle: string;
  chapterSubtitle: string;
}

export interface TurnInstruction {
  index: number;
  instruction: string;
  roadName: string;
  distanceM: number;
  localX: number;
  localZ: number;
  lat: number;
  lon: number;
  turnType: "start" | "left" | "right" | "slight_left" | "slight_right" | "straight" | "arrive";
}

export interface ComputedRoute {
  from: CatalogItem;
  to: CatalogItem;
  totalDistanceM: number;
  estimatedWalkMinutes: number;
  pathPoints: [number, number][]; // [local_x, local_z]
  turns: TurnInstruction[];
  disclaimer: string;
}

export interface CameraTargetRequest {
  id: number;
  position?: [number, number, number];
  target: [number, number, number];
  distance?: number;
  polarAngle?: number;
  azimuthAngle?: number;
  mode?: CameraMode;
}
