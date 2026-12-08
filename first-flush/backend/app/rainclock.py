"""
RainClock Constrained Intervention Scheduling Engine

Distinguishes:
- Risk priority vs. execution feasibility before storm arrival
- Active-drain safety constraints (blocks active-drain clearing once rain starts)
- Site accessibility constraints
- Deterministic multi-team dispatch simulation
"""

from datetime import datetime, timedelta
from typing import List, Optional

from app.time_utils import utc_now


SAFETY_BUFFER_MIN = 15


def schedule_interventions(
    locations: List[dict],
    rainfall_start: datetime,
    num_teams: int = 2,
    inspection_duration_min: int = 25,
    cleaning_duration_min: int = 55,
    travel_time_min: int = 20,
    rainfall_active: bool = False,
    current_time: Optional[datetime] = None,
) -> dict:
    if current_time is None:
        current_time = utc_now()

    # Strip tzinfo if mixed naive/aware
    if rainfall_start.tzinfo is not None:
        rainfall_start = rainfall_start.replace(tzinfo=None)
    if current_time.tzinfo is not None:
        current_time = current_time.replace(tzinfo=None)

    available_time_min = max(0.0, (rainfall_start - current_time).total_seconds() / 60.0)
    usable_window_min = max(0.0, available_time_min - SAFETY_BUFFER_MIN)
    warnings: List[str] = []

    sorted_locations = sorted(
        locations,
        key=lambda x: (x.get("risk_score") if x.get("risk_score") is not None else -1),
        reverse=True,
    )

    if rainfall_active or available_time_min <= SAFETY_BUFFER_MIN:
        reason = (
            "Active rainfall in progress: active-drain entry restricted for crew safety."
            if rainfall_active
            else f"Insufficient pre-rain window ({available_time_min:.0f} min remaining vs {SAFETY_BUFFER_MIN} min safety buffer)."
        )
        warnings.append(reason)
        unassigned = [
            {
                "location": loc,
                "reason": reason,
                "safety_blocked": True,
                "alternative": "Schedule post-rainfall safety inspection once runoff subsides",
            }
            for loc in sorted_locations
        ]
        return {
            "assignments": [],
            "unassigned": unassigned,
            "warnings": warnings,
            "comparison": _generate_comparison(sorted_locations, [], available_time_min, num_teams, inspection_duration_min, cleaning_duration_min, travel_time_min, rainfall_active),
            "total_available_minutes": round(available_time_min, 1),
            "usable_window_minutes": 0.0,
            "safety_buffer_minutes": SAFETY_BUFFER_MIN,
            "computed_at": utc_now().isoformat(),
            "requires_human_approval": True,
            "is_simulated": True,
        }

    teams = [{"team_id": f"Team-{chr(65 + i)}", "tasks": [], "elapsed_min": 0} for i in range(num_teams)]
    assigned = []
    unassigned = []
    task_duration = inspection_duration_min + cleaning_duration_min

    for idx, loc in enumerate(sorted_locations):
        if not loc.get("is_accessible", True):
            reason = loc.get("accessibility_note") or "Site currently marked inaccessible"
            unassigned.append({
                "location": loc,
                "reason": reason,
                "safety_blocked": False,
                "alternative": "Re-check access or assign remote perimeter inspection",
            })
            warnings.append(f"{loc.get('name')}: skipped ({reason}).")
            continue

        loc_travel = loc.get("travel_time_from_depot_min")
        base_travel = loc_travel if loc_travel is not None else travel_time_min

        # Evaluate candidate teams: pick team finishing earliest that fits within usable_window_min
        best_team = min(teams, key=lambda t: t["elapsed_min"])
        leg_travel = base_travel if not best_team["tasks"] else travel_time_min
        projected_finish = best_team["elapsed_min"] + leg_travel + task_duration

        if projected_finish <= usable_window_min:
            start_dt = current_time + timedelta(minutes=best_team["elapsed_min"] + leg_travel)
            end_dt = start_dt + timedelta(minutes=task_duration)
            buffer_after = available_time_min - projected_finish

            task_entry = {
                "team_id": best_team["team_id"],
                "location_db_id": loc.get("id"),
                "location_id": loc.get("location_id"),
                "location_name": loc.get("name"),
                "risk_score": loc.get("risk_score"),
                "risk_category": loc.get("risk_category", "unknown"),
                "priority_rank": idx + 1,
                "start_time": start_dt.isoformat(),
                "end_time": end_dt.isoformat(),
                "travel_min": leg_travel,
                "inspection_min": inspection_duration_min,
                "cleaning_min": cleaning_duration_min,
                "buffer_before_rain_min": round(buffer_after, 1),
                "feasible": True,
            }
            best_team["tasks"].append(task_entry)
            best_team["elapsed_min"] = projected_finish
            assigned.append(task_entry)
        else:
            # Check if an inspection-only pre-rain pass fits (still respects safety buffer)
            inspect_finish = best_team["elapsed_min"] + leg_travel + inspection_duration_min
            reason = (
                f"Full cleanup needs {projected_finish:.0f} min cumulative; "
                f"usable pre-rain window is {usable_window_min:.0f} min (incl. {SAFETY_BUFFER_MIN} min safety buffer)."
            )
            alternative = (
                f"Rapid {inspection_duration_min}-min assessment feasible, or schedule post-rainfall inspection"
                if inspect_finish <= usable_window_min
                else "Schedule post-rainfall inspection & recovery"
            )
            if loc.get("risk_category") in ("high", "critical"):
                warnings.append(f"{loc.get('name')} ({loc.get('risk_category')} risk): {reason}")

            unassigned.append({
                "location": loc,
                "reason": reason,
                "safety_blocked": False,
                "alternative": alternative,
            })

    active_teams = [t for t in teams if t["tasks"]]
    comparison = _generate_comparison(
        sorted_locations,
        assigned,
        usable_window_min,
        num_teams,
        inspection_duration_min,
        cleaning_duration_min,
        travel_time_min,
        rainfall_active,
    )

    return {
        "assignments": active_teams,
        "unassigned": unassigned,
        "warnings": warnings,
        "comparison": comparison,
        "total_available_minutes": round(available_time_min, 1),
        "usable_window_minutes": round(usable_window_min, 1),
        "safety_buffer_minutes": SAFETY_BUFFER_MIN,
        "computed_at": utc_now().isoformat(),
        "requires_human_approval": True,
        "is_simulated": True,
    }


def _generate_comparison(
    sorted_locations: List[dict],
    rainclock_assigned: List[dict],
    usable_window_min: float,
    num_teams: int,
    inspection_min: int,
    cleaning_min: int,
    travel_min: int,
    rainfall_active: bool,
) -> dict:
    # Routine fixed order (alphabetical/ID order) under the same time/team budget
    fixed_order = sorted(sorted_locations, key=lambda l: l.get("location_id", ""))
    routine_teams = [0 for _ in range(num_teams)]
    routine_covered = []
    task_dur = inspection_min + cleaning_min

    if not rainfall_active and usable_window_min > 0:
        for loc in fixed_order:
            if not loc.get("is_accessible", True):
                continue
            min_idx = min(range(num_teams), key=lambda i: routine_teams[i])
            leg = (loc.get("travel_time_from_depot_min") or travel_min) if routine_teams[min_idx] == 0 else travel_min
            if routine_teams[min_idx] + leg + task_dur <= usable_window_min:
                routine_teams[min_idx] += leg + task_dur
                routine_covered.append(loc)

    # Risk-only (ignores feasibility / travel / safety windows — would attempt top N regardless)
    risk_only_attempted = [l for l in sorted_locations if not rainfall_active][: len(sorted_locations)]
    feasible_if_risk_only = sum(1 for l in rainclock_assigned)

    return {
        "routine": {
            "label": "Routine Fixed Rotation",
            "locations_covered": len(routine_covered),
            "high_risk_covered": sum(1 for l in routine_covered if l.get("risk_category") in ("high", "critical")),
            "total_risk_score_addressed": round(sum((l.get("risk_score") or 0) for l in routine_covered), 1),
            "feasible_within_window": True,
            "description": "Visits drains in fixed ID order without rainfall or risk adaptation.",
        },
        "risk_only": {
            "label": "Unconstrained Risk-Only",
            "locations_attempted": len(risk_only_attempted),
            "locations_covered": feasible_if_risk_only,
            "high_risk_covered": sum(1 for l in risk_only_attempted if l.get("risk_category") in ("high", "critical")),
            "total_risk_score_addressed": round(sum((l.get("risk_score") or 0) for l in risk_only_attempted), 1),
            "feasible_within_window": len(risk_only_attempted) <= feasible_if_risk_only,
            "description": "Ranks by risk alone without travel, team, or pre-rain cutoff checks; risks mid-storm exposure.",
        },
        "rainclock": {
            "label": "RainClock Constrained",
            "locations_covered": len(rainclock_assigned),
            "high_risk_covered": sum(1 for a in rainclock_assigned if a.get("risk_category") in ("high", "critical")),
            "total_risk_score_addressed": round(sum((a.get("risk_score") or 0) for a in rainclock_assigned), 1),
            "feasible_within_window": True,
            "description": "Prioritizes highest risk achievable safely before storm onset with explicit safety buffer.",
        },
        "note": "Simulated comparison only. Coverage indicates planned feasible risk-weighted interventions, not verified kilograms prevented from reaching the ocean.",
    }
