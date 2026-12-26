Place your genuine OpenStreetMap export for Feni (5000m x 5000m) here as:

  public/maps/Feni_5km.geojson

Vite serves everything inside public/ at the web root, so this file becomes:

  /maps/Feni_5km.geojson

Recommended bounding box (matches src/game/map/feniConfig.js):
  west:  91.37205
  south: 22.98432
  east:  91.42095
  north: 23.02928

Expected GeoJSON root structure:
  { "type": "FeatureCollection", "features": [ ... ] }

No fake or procedural OSM buildings are generated when this file is missing.
