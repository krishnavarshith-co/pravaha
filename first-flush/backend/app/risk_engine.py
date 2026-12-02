"""
Risk Scoring Engine v1.0 (Illustrative Weighted Framework)

Weights:
- Rainfall intensity: 30% (Normalized 0-50 mm/hr)
- Antecedent dry period: 20% (Normalized 0-30 days)
- Historical plastic observations: 20% (Normalized 0.0-1.0)
- Drainage characteristics: 15% (Normalized 0.0-1.0)
- Land-use exposure: 15% (Normalized 0.0-1.0)

Formula:
Risk Score = 100 * sum(weight * normalized_factor)

Categories (illustrative thresholds, not scientifically validated boundaries):
- 0-25: low
- 26-50: moderate
- 51-75: high
- 76-100: critical

Missing-data policy:
- Never silently replace missing inputs with zero.
- Excluded missing factors are listed in missing_data_warnings, and available
  factor weights are proportionally re-normalized while flagging reduced completeness.
"""

from typing import Optional

WEIGHTS = {
    "rainfall_intensity": 0.30,
    "antecedent_dry_period": 0.20,
    "historical_plastic": 0.20,
    "drainage_condition": 0.15,
    "land_use": 0.15,
}

RAINFALL_MAX_MM_HR = 50.0
DRY_PERIOD_MAX_DAYS = 30.0

LAND_USE_SCORES = {
    "market": 0.90,
    "commercial": 0.85,
    "residential_dense": 0.75,
    "mixed": 0.70,
    "industrial": 0.65,
    "residential": 0.60,
    "open": 0.30,
    "park": 0.20,
}

DRAINAGE_TYPE_BASELINE = {
    "open_nala": 0.75,
    "open_channel": 0.65,
    "covered_channel": 0.50,
    "box_culvert": 0.45,
    "junction": 0.55,
    "outfall": 0.40,
}


def normalize(value: float, max_val: float) -> float:
    if max_val <= 0:
        return 0.0
    return min(max(value / max_val, 0.0), 1.0)


def get_risk_category(score: float) -> str:
    if score <= 25:
        return "low"
    if score <= 50:
        return "moderate"
    if score <= 75:
        return "high"
    return "critical"


def calculate_risk(
    rainfall_intensity_mm_hr: Optional[float] = None,
    antecedent_dry_days: Optional[float] = None,
    historical_plastic_score: Optional[float] = None,
    drainage_condition_score: Optional[float] = None,
    land_use: Optional[str] = None,
) -> dict:
    warnings: list[str] = []
    factors: dict[str, Optional[float]] = {}

    if rainfall_intensity_mm_hr is not None:
        factors["rainfall_intensity"] = normalize(rainfall_intensity_mm_hr, RAINFALL_MAX_MM_HR)
    else:
        factors["rainfall_intensity"] = None
        warnings.append("Missing rainfall intensity input; excluded instead of assuming 0 mm/hr.")

    if antecedent_dry_days is not None:
        factors["antecedent_dry_period"] = normalize(antecedent_dry_days, DRY_PERIOD_MAX_DAYS)
    else:
        factors["antecedent_dry_period"] = None
        warnings.append("Missing antecedent dry period input; excluded instead of assuming 0 days.")

    if historical_plastic_score is not None:
        factors["historical_plastic"] = min(max(float(historical_plastic_score), 0.0), 1.0)
    else:
        factors["historical_plastic"] = None
        warnings.append("No submitted field plastic observation available; factor marked missing.")

    if drainage_condition_score is not None:
        factors["drainage_condition"] = min(max(float(drainage_condition_score), 0.0), 1.0)
    else:
        factors["drainage_condition"] = None
        warnings.append("Missing drainage condition/characteristic score; factor marked missing.")

    if land_use is not None and land_use in LAND_USE_SCORES:
        factors["land_use"] = LAND_USE_SCORES[land_use]
    elif land_use is not None:
        factors["land_use"] = 0.50
        warnings.append(f"Unrecognized land use '{land_use}'; using neutral 0.50 exposure.")
    else:
        factors["land_use"] = None
        warnings.append("Missing land-use exposure metadata; factor marked missing.")

    available = {k: v for k, v in factors.items() if v is not None}

    if not available:
        return {
            "total_risk_score": None,
            "risk_category": None,
            "factor_contributions": {
                k: {"raw_value": None, "weight": WEIGHTS[k], "adjusted_weight": 0.0, "contribution": None, "status": "missing"}
                for k in WEIGHTS
            },
            "missing_data_warnings": warnings + ["Unable to compute risk score without any factor inputs."],
            "completeness_pct": 0.0,
            "is_calibrated_probability": False,
            "scoring_version": "v1.0-illustrative",
        }

    total_available_weight = sum(WEIGHTS[k] for k in available)
    weighted_sum = 0.0
    contributions: dict[str, dict] = {}

    for key, base_weight in WEIGHTS.items():
        val = factors[key]
        if val is None:
            contributions[key] = {
                "raw_value": None,
                "weight": base_weight,
                "adjusted_weight": 0.0,
                "contribution": None,
                "status": "missing",
            }
        else:
            adj_weight = base_weight / total_available_weight
            contrib = adj_weight * val
            weighted_sum += contrib
            contributions[key] = {
                "raw_value": round(val, 3),
                "weight": base_weight,
                "adjusted_weight": round(adj_weight, 3),
                "contribution": round(contrib * 100, 1),
                "status": "available",
            }

    total_score = round(weighted_sum * 100, 1)

    return {
        "total_risk_score": total_score,
        "risk_category": get_risk_category(total_score),
        "factor_contributions": contributions,
        "missing_data_warnings": warnings,
        "completeness_pct": round(total_available_weight * 100, 1),
        "is_calibrated_probability": False,
        "scoring_version": "v1.0-illustrative",
    }
