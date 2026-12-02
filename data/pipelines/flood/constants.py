from pipelines.flood.footprint_method import RegriddingMethod

MINIMUM_RETURN_PERIOD = "1.5yr"

# Flood depth greyscale 1..255 maps linearly to 0..this depth; must match the API's flood depth colorization config.
FLOOD_DEPTH_GREYSCALE_MAX_METRES = 10.0

# Minimum allowed number of 'ensemble' forecast files in the GloFAS data.
# If fewer than this, fail the data load (which alerts the team of an error)
# and do not run the forecast pipeline.
GLOFAS_MIN_ENSEMBLE_COUNT = 34  # 2/3 of the total number of ensemble members

# Percentile bounds for the waterDischarge geo-feature attribute's low/high forecast range.
WATER_DISCHARGE_LOW_PERCENTILE = 10
WATER_DISCHARGE_HIGH_PERCENTILE = 90

# --- Flood footprint: a return period per GloFAS cell ---

# Version of the return period curves. ECMWF has not published the v5 curves yet.
GLOFAS_VERSION = "v4"

# Cells with a flatter curve do not drive the footprint: on such a curve, even no water reads as a
# flood. They take the return period of the nearest cell that does drive.
# GloFAS uses the same value on the forecast discharge: it only shows a flood signal where the
# discharge exceeds 0.1 m3/s (https://confluence.ecmwf.int/display/CEMS/GloFAS+Flood+Summary).
MINIMUM_GUMBEL_SCALE_CUBIC_METRES_PER_SECOND = 0.1

# CLIMADA's default: each pixel blends the return periods of the four cells around it.
REGRIDDING_METHOD = RegriddingMethod.BILINEAR

# Shallower water is left out of the footprint and of the exposed population. This also leaves
# out most of the rivers at their usual level, whose depth is a small fraction of the lowest flood
# map. 0.05 m lies between the 0.02 m of the 510 Philippines trigger study and the 0.2 m of
# published benchmarks, and comes close to 0.02 m with rivers below 1.5 years left dry.
MINIMUM_FLOOD_DEPTH_METRES = 0.05
