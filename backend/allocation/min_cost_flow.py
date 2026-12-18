import networkx as nx

DEFAULT_PENALTY_B = 100_000


def solve_resource_allocation(
    resource: str,
    warehouse_supply: dict[str, int],
    ngo_demand: dict[str, int],
    ngo_priorities: dict[str, float],
    edge_distances_meters: dict[tuple[str, str], int],
    penalty_b: int = DEFAULT_PENALTY_B,
) -> dict:
    active_ngos = {nid: d for nid, d in ngo_demand.items() if d > 0}
    total_demand = sum(active_ngos.values())

    if total_demand == 0:
        return {"resource": resource, "allocations": [], "unmet_demand": [], "total_cost": 0}

    active_warehouses = {wid: s for wid, s in warehouse_supply.items() if s > 0}

    g = nx.DiGraph()
    source = "__SOURCE__"
    sink = "__SINK__"
    dummy = "__DUMMY__"

    g.add_node(source, demand=-total_demand)
    g.add_node(sink, demand=total_demand)
    g.add_node(dummy, demand=0)

    for wid, supply in active_warehouses.items():
        w_node = f"WH::{wid}"
        g.add_edge(source, w_node, capacity=int(supply), weight=0)

    g.add_edge(source, dummy, capacity=int(total_demand), weight=0)

    for nid, dem in active_ngos.items():
        n_node = f"NGO::{nid}"
        g.add_edge(n_node, sink, capacity=int(dem), weight=0)

        priority = ngo_priorities.get(nid, 0.0)
        unmet_penalty = int(round(penalty_b * priority))
        g.add_edge(dummy, n_node, capacity=int(dem), weight=unmet_penalty)

    for (wid, nid), dist_m in edge_distances_meters.items():
        if wid in active_warehouses and nid in active_ngos:
            cap = min(active_warehouses[wid], active_ngos[nid])
            g.add_edge(f"WH::{wid}", f"NGO::{nid}", capacity=int(cap), weight=int(dist_m))

    flow_cost, flow_dict = nx.network_simplex(g)

    allocations = []
    for wid in active_warehouses:
        w_node = f"WH::{wid}"
        for target, qty in flow_dict.get(w_node, {}).items():
            if qty > 0 and target.startswith("NGO::"):
                nid = target.removeprefix("NGO::")
                allocations.append({
                    "warehouse_id": wid,
                    "ngo_id": nid,
                    "resource": resource,
                    "allocated_quantity": int(qty),
                    "road_distance_meters": int(edge_distances_meters[(wid, nid)]),
                    "priority_score": ngo_priorities.get(nid, 0.0),
                })

    unmet_demand = []
    for nid in active_ngos:
        n_node = f"NGO::{nid}"
        unmet_qty = int(flow_dict.get(dummy, {}).get(n_node, 0))
        if unmet_qty > 0:
            has_any_edge = any((wid, nid) in edge_distances_meters for wid in active_warehouses)
            unmet_demand.append({
                "ngo_id": nid,
                "resource": resource,
                "quantity": unmet_qty,
                "manual_review": not has_any_edge,
            })

    return {
        "resource": resource,
        "allocations": allocations,
        "unmet_demand": unmet_demand,
        "total_cost": int(flow_cost),
    }
