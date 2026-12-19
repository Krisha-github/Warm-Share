"""Tests for the demand → priority → min-cost-flow pipeline."""
import pytest
from allocation.demand import build_ngo_demand
from allocation.priority import compute_resource_priorities
from allocation.min_cost_flow import solve_resource_allocation


REQUESTS = [
    {"ngo_id": "NGO-SHILLONG", "requested_quantity": 100, "current_stock": 10, "approved_incoming_quantity": 0},
    {"ngo_id": "NGO-ITANAGAR", "requested_quantity": 100, "current_stock": 20, "approved_incoming_quantity": 0},
    {"ngo_id": "NGO-KAMRUP",   "requested_quantity": 50,  "current_stock": 30, "approved_incoming_quantity": 0},
]
WEATHER = {
    "NGO-SHILLONG": {"blankets": 0.85, "warm_clothes": 0.85, "tarpaulin_sheets": 0.90},
    "NGO-ITANAGAR": {"blankets": 0.95, "warm_clothes": 0.95, "tarpaulin_sheets": 0.40},
    "NGO-KAMRUP":   {"blankets": 0.25, "warm_clothes": 0.25, "tarpaulin_sheets": 0.30},
}
EDGES = {
    ("WH-GUWAHATI", "NGO-SHILLONG"): 100_000,
    ("WH-GUWAHATI", "NGO-KAMRUP"):   18_000,
    ("WH-TEZPUR",   "NGO-ITANAGAR"): 170_000,
    ("WH-TEZPUR",   "NGO-SHILLONG"): 260_000,
}


def test_demand_build():
    demand = build_ngo_demand(REQUESTS)
    assert demand["NGO-SHILLONG"] == 90   # 100 - 10
    assert demand["NGO-ITANAGAR"] == 80   # 100 - 20
    assert demand["NGO-KAMRUP"] == 20     # 50 - 30


def test_priorities_non_negative():
    priorities = compute_resource_priorities(REQUESTS, WEATHER, "blankets")
    for ngo_id, score in priorities.items():
        assert score >= 0.0, f"{ngo_id} has negative priority"


def test_allocation_all_demand_met_with_enough_supply():
    demand = build_ngo_demand(REQUESTS)
    priorities = compute_resource_priorities(REQUESTS, WEATHER, "blankets")
    result = solve_resource_allocation(
        resource="blankets",
        warehouse_supply={"WH-GUWAHATI": 200, "WH-TEZPUR": 200},
        ngo_demand=demand,
        ngo_priorities=priorities,
        edge_distances_meters=EDGES,
    )
    assert result["unmet_demand"] == [], f"Expected no unmet demand, got: {result['unmet_demand']}"
    total_allocated = sum(a["allocated_quantity"] for a in result["allocations"])
    total_demand = sum(demand.values())
    assert total_allocated == total_demand


def test_allocation_partial_supply():
    demand = build_ngo_demand(REQUESTS)
    priorities = compute_resource_priorities(REQUESTS, WEATHER, "blankets")
    result = solve_resource_allocation(
        resource="blankets",
        warehouse_supply={"WH-GUWAHATI": 50},
        ngo_demand=demand,
        ngo_priorities=priorities,
        edge_distances_meters=EDGES,
    )
    total_allocated = sum(a["allocated_quantity"] for a in result["allocations"])
    assert total_allocated <= 50
    assert len(result["unmet_demand"]) > 0


def test_allocation_no_demand():
    result = solve_resource_allocation(
        resource="blankets",
        warehouse_supply={"WH-GUWAHATI": 100},
        ngo_demand={},
        ngo_priorities={},
        edge_distances_meters={},
    )
    assert result["allocations"] == []
    assert result["unmet_demand"] == []
