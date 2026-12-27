DON'T LOOK BEHIND — Real-World Feni 5,000m x 5,000m GIS Data Directory

Expected files (optional — never fabricated when absent):
  1. public/maps/Feni_5km.geojson   (OpenStreetMap FeatureCollection export, ODbL)
  2. public/maps/Feni_DEM.json      (Optional Digital Elevation Model grid JSON)
     Format: { "width": N, "height": M, "elevations": [...N*M values in meters...] }

You can also upload both files directly at runtime inside the in-game
"Feni 5x5 km GIS World" modal using "Import OSM GeoJSON" and "Import DEM",
or click "Overpass Query" to copy the exact query for https://overpass-turbo.eu.

Bounding box (matches src/game/map/feniConfig.js):
  center: 23.0068, 91.3965 (Feni, Bangladesh)
  west:   91.37205
  south:  22.98432
  east:   91.42095
  north:  23.02928
  span:   5000m x 5000m (25 km^2, 20x20 chunks of 250m)

Attribution required for real OSM exports:
  Map data (c) OpenStreetMap contributors (ODbL)

Honesty rule: No fake buildings, roads, hills, or landmarks are invented when
these datasets are missing.
