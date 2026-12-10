import type { StyleSpecification } from "maplibre-gl";
import {
  ATLAS_PALETTE,
  OFFLINE_MUMBAI_GEOJSON,
  type AtlasLayersConfig,
  type MapStyleId,
} from "./atlas-model";

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: [],
};

/**
 * Build a complete self-contained MapLibre GL StyleSpecification for the requested
 * PRAVAHA Atlas V3 style, keeping external vector/raster/terrain sources opt-in
 * and retaining a local schematic GeoJSON base for zero-blank-frame offline use.
 */
export function buildAtlasMapStyle(options: {
  styleId: MapStyleId;
  layers: AtlasLayersConfig;
  offlineFallbackOnly?: boolean;
}): StyleSpecification {
  const { styleId, layers, offlineFallbackOnly = false } = options;
  const isSatellite = styleId === "satellite";
  const useSatellite = isSatellite || layers.satellite.visible;
  const isArch3D = styleId === "architectural_3d";
  const isInfra = styleId === "infrastructure";
  const isRisk = styleId === "risk";

  const showVectorBasemap = layers.basemap.visible && !offlineFallbackOnly;
  const basemapOpacity = isInfra ? Math.min(0.65, layers.basemap.opacity) : isRisk ? Math.min(0.58, layers.basemap.opacity) : layers.basemap.opacity;

  const sources: StyleSpecification["sources"] = {
    "pravaha-offline-schema": {
      type: "geojson",
      data: OFFLINE_MUMBAI_GEOJSON,
    },
    "pravaha-halos": { type: "geojson", data: EMPTY_FC },
    "pravaha-network": { type: "geojson", data: EMPTY_FC },
    "pravaha-particles": { type: "geojson", data: EMPTY_FC },
    "pravaha-rainclock": { type: "geojson", data: EMPTY_FC },
    "pravaha-measure": { type: "geojson", data: EMPTY_FC },
  };

  if (!offlineFallbackOnly) {
    sources.openmaptiles = {
      type: "vector",
      url: "https://tiles.openfreemap.org/planet",
    };
    sources["esri-satellite"] = {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 18,
      attribution:
        "Imagery © Esri, Vantor, Earthstar Geographics, GIS User Community",
    };
    sources["mapterhorn-dem"] = {
      type: "raster-dem",
      tiles: ["https://tiles.mapterhorn.com/{z}/{x}/{y}.webp"],
      tileSize: 512,
      maxzoom: 12,
      encoding: "terrarium",
      attribution:
        'Elevation <a href="https://mapterhorn.com/attribution">© Mapterhorn</a>',
    };
  }

  const styleLayers: StyleSpecification["layers"] = [
    {
      id: "pravaha-ocean-bg",
      type: "background",
      paint: {
        "background-color": isSatellite ? "#1D383D" : "#B5D3D2",
      },
    },
    // Offline schematic fallback polygon layer (always present beneath network tiles)
    {
      id: "pravaha-offline-land",
      type: "fill",
      source: "pravaha-offline-schema",
      filter: ["==", ["get", "kind"], "land"],
      paint: {
        "fill-color": "#FAF9F6",
        "fill-opacity": 0.96,
      },
    },
    {
      id: "pravaha-offline-green",
      type: "fill",
      source: "pravaha-offline-schema",
      filter: ["==", ["get", "kind"], "green"],
      paint: {
        "fill-color": "#DCE6DF",
        "fill-opacity": 0.88,
      },
    },
    {
      id: "pravaha-offline-waterway",
      type: "line",
      source: "pravaha-offline-schema",
      filter: ["==", ["get", "kind"], "water_channel"],
      paint: {
        "line-color": ATLAS_PALETTE.glacierBlue,
        "line-width": 4,
        "line-opacity": 0.85,
      },
    },
  ];

  if (!offlineFallbackOnly) {
    if (showVectorBasemap) {
      styleLayers.push(
        {
          id: "om-land",
          type: "fill",
          source: "openmaptiles",
          "source-layer": "landuse",
          paint: {
            "fill-color": [
              "match",
              ["get", "class"],
              "commercial",
              "#F2EFE8",
              "industrial",
              "#EAE6DD",
              "residential",
              "#F7F5EF",
              "park",
              "#DDE7DF",
              "#F5F3EC",
            ],
            "fill-opacity": basemapOpacity,
          },
        },
        {
          id: "om-park",
          type: "fill",
          source: "openmaptiles",
          "source-layer": "park",
          paint: {
            "fill-color": "#D7E4DB",
            "fill-opacity": basemapOpacity * 0.9,
          },
        },
        {
          id: "om-water",
          type: "fill",
          source: "openmaptiles",
          "source-layer": "water",
          paint: {
            "fill-color": isRisk ? "#CADCE0" : "#B5D3D2",
            "fill-opacity": basemapOpacity,
          },
        },
        {
          id: "om-waterway",
          type: "line",
          source: "openmaptiles",
          "source-layer": "waterway",
          paint: {
            "line-color": "#89BAC7",
            "line-width": ["interpolate", ["linear"], ["zoom"], 10, 1, 15, 3.2],
            "line-opacity": basemapOpacity,
          },
        },
      );
    }

    if (useSatellite) {
      styleLayers.push({
        id: "pravaha-satellite-raster",
        type: "raster",
        source: "esri-satellite",
        paint: {
          "raster-opacity": layers.satellite.visible
            ? layers.satellite.opacity
            : isSatellite
              ? 0.96
              : 0,
          "raster-resampling": "linear",
          "raster-saturation": isSatellite ? -0.06 : -0.14,
          "raster-contrast": 0.05,
        },
      });
    }

    if (layers.terrain.visible) {
      styleLayers.push({
        id: "pravaha-terrain-hillshade",
        type: "hillshade",
        source: "mapterhorn-dem",
        paint: {
          "hillshade-exaggeration": isArch3D
            ? 0.45 * layers.terrain.opacity
            : 0.25 * layers.terrain.opacity,
          "hillshade-shadow-color": "#26403C",
          "hillshade-highlight-color": ATLAS_PALETTE.pearlWhite,
          "hillshade-accent-color": "#738D86",
        },
      });
    }

    if (showVectorBasemap) {
      styleLayers.push(
        {
          id: "om-roads-minor",
          type: "line",
          source: "openmaptiles",
          "source-layer": "transportation",
          filter: ["match", ["get", "class"], ["motorway", "trunk", "primary"], false, true],
          minzoom: 12,
          paint: {
            "line-color": useSatellite ? "rgba(253, 252, 249, 0.25)" : "#E8E4DA",
            "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.6, 16, 2.2],
            "line-opacity": isInfra ? 0.42 : basemapOpacity,
          },
        },
        {
          id: "om-roads-major",
          type: "line",
          source: "openmaptiles",
          "source-layer": "transportation",
          filter: ["match", ["get", "class"], ["motorway", "trunk", "primary", "secondary"], true, false],
          paint: {
            "line-color": useSatellite ? "rgba(253, 252, 249, 0.42)" : "#D9D2C4",
            "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.9, 15, 3.6],
            "line-opacity": isRisk ? 0.55 : basemapOpacity,
          },
        },
        {
          id: "om-boundaries",
          type: "line",
          source: "openmaptiles",
          "source-layer": "boundary",
          paint: {
            "line-color": "#A3B4AD",
            "line-dasharray": [3, 3],
            "line-width": 1,
            "line-opacity": 0.45,
          },
        },
      );
    }

    if (layers.buildings.visible) {
      styleLayers.push({
        id: "pravaha-buildings-3d",
        type: "fill-extrusion",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 12.6,
        paint: {
          "fill-extrusion-color": isArch3D
            ? "#E6DFD1"
            : useSatellite
              ? "#DDD5C6"
              : "#ECE7DC",
          "fill-extrusion-height": [
            "coalesce",
            ["get", "render_height"],
            8,
          ],
          "fill-extrusion-base": [
            "coalesce",
            ["get", "render_min_height"],
            0,
          ],
          "fill-extrusion-opacity": isArch3D
            ? Math.min(0.88, layers.buildings.opacity + 0.14)
            : useSatellite
              ? 0.26 * layers.buildings.opacity
              : 0.55 * layers.buildings.opacity,
          "fill-extrusion-vertical-gradient": true,
        },
      });
    }

    if (showVectorBasemap) {
      styleLayers.push(
        {
          id: "om-place-labels",
          type: "symbol",
          source: "openmaptiles",
          "source-layer": "place",
          minzoom: 10,
          layout: {
            "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
            "text-font": ["Noto Sans Regular"],
            "text-size": [
              "match",
              ["get", "class"],
              "city",
              15,
              "suburb",
              12.5,
              11,
            ],
            "text-anchor": "center",
          },
          paint: {
            "text-color": useSatellite
              ? ATLAS_PALETTE.pearlWhite
              : ATLAS_PALETTE.atlanticInk,
            "text-halo-color": useSatellite
              ? "rgba(23, 45, 43, 0.78)"
              : ATLAS_PALETTE.porcelainIvory,
            "text-halo-width": 1.6,
            "text-opacity": isRisk ? 0.65 : 0.92,
          },
        },
        {
          id: "om-road-labels",
          type: "symbol",
          source: "openmaptiles",
          "source-layer": "transportation_name",
          minzoom: 13.5,
          layout: {
            "symbol-placement": "line",
            "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
            "text-font": ["Noto Sans Regular"],
            "text-size": 10.5,
          },
          paint: {
            "text-color": useSatellite ? "#ECE8DF" : "#516460",
            "text-halo-color": useSatellite
              ? "rgba(23, 45, 43, 0.72)"
              : ATLAS_PALETTE.porcelainIvory,
            "text-halo-width": 1.2,
          },
        },
      );
    }
  }

  // Operational & conceptual PRAVAHA layers (always crisp on top!)
  styleLayers.push(
    {
      id: "pravaha-halos-fill",
      type: "fill",
      source: "pravaha-halos",
      paint: {
        "fill-color": ["get", "color"],
        "fill-opacity": ["*", ["coalesce", ["get", "weight"], 1], layers.riskHalos.visible ? layers.riskHalos.opacity : 0],
      },
    },
    {
      id: "pravaha-halos-outline",
      type: "line",
      source: "pravaha-halos",
      paint: {
        "line-color": ["get", "color"],
        "line-width": 1.4,
        "line-dasharray": [3, 3],
        "line-opacity": layers.riskHalos.visible ? 0.65 : 0,
      },
    },
    {
      id: "pravaha-network-casing",
      type: "line",
      source: "pravaha-network",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ATLAS_PALETTE.pearlWhite,
        "line-width": ["case", ["get", "highlighted"], 8, 5.5],
        "line-opacity": layers.network.visible ? 0.85 * layers.network.opacity : 0,
      },
    },
    {
      id: "pravaha-network-line",
      type: "line",
      source: "pravaha-network",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": [
          "case",
          ["get", "upstreamHighlighted"],
          ATLAS_PALETTE.champagneBronze,
          ["get", "highlighted"],
          ATLAS_PALETTE.deepOceanJade,
          "#526762",
        ],
        "line-width": [
          "case",
          ["any", ["get", "highlighted"], ["get", "upstreamHighlighted"]],
          3.4,
          2,
        ],
        "line-dasharray": [2, 1.8],
        "line-opacity": layers.network.visible ? layers.network.opacity : 0,
      },
    },
    {
      id: "pravaha-particles-circle",
      type: "circle",
      source: "pravaha-particles",
      paint: {
        "circle-radius": ["case", ["get", "highlighted"], 4.4, 3.2],
        "circle-color": [
          "case",
          ["get", "safetyAlert"],
          "#B74B49",
          ATLAS_PALETTE.champagneBronze,
        ],
        "circle-stroke-color": ATLAS_PALETTE.pearlWhite,
        "circle-stroke-width": 1.3,
        "circle-opacity": layers.network.visible ? 0.95 : 0,
      },
    },
    {
      id: "pravaha-rainclock-line",
      type: "line",
      source: "pravaha-rainclock",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": [
          "match",
          ["get", "teamId"],
          "Team-A",
          "#19463F",
          "Team-B",
          "#8B6B3F",
          "#3B5954",
        ],
        "line-width": 3,
        "line-dasharray": [4, 2.5],
        "line-opacity": layers.rainclock.visible ? layers.rainclock.opacity : 0,
      },
    },
    {
      id: "pravaha-measure-line",
      type: "line",
      source: "pravaha-measure",
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ATLAS_PALETTE.atlanticInk,
        "line-width": 2.5,
        "line-dasharray": [3, 2],
      },
    },
    {
      id: "pravaha-measure-points",
      type: "circle",
      source: "pravaha-measure",
      filter: ["==", ["geometry-type"], "Point"],
      paint: {
        "circle-radius": 5,
        "circle-color": ATLAS_PALETTE.champagneBronze,
        "circle-stroke-color": ATLAS_PALETTE.pearlWhite,
        "circle-stroke-width": 2,
      },
    },
  );

  return {
    version: 8,
    glyphs: offlineFallbackOnly
      ? undefined
      : "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources,
    layers: styleLayers,
    ...(isArch3D && layers.terrain.visible && !offlineFallbackOnly
      ? {
          terrain: {
            source: "mapterhorn-dem",
            exaggeration: 1.35,
          },
        }
      : {}),
  };
}
