/**
 * Real-Network A* Pedestrian & Campus Route Finder
 *
 * Computes shortest paths strictly along verified OpenStreetMap mapped roads
 * and pedestrian pathways (data/routing-graph.json). Never routes through
 * buildings, lakes, unmapped forests, or fictional shortcuts.
 */

import type { CatalogItem, ComputedRoute, RoutingGraphData, TurnInstruction } from "./types";

const WALKING_SPEED_MPS = 1.35; // Typical campus brisk walking speed (~4.86 km/h)

interface HeapEntry {
  node: number;
  f: number;
}

class MinHeap {
  private data: HeapEntry[] = [];
  get size(): number {
    return this.data.length;
  }
  push(entry: HeapEntry): void {
    this.data.push(entry);
    let i = this.data.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.data[p].f <= this.data[i].f) break;
      [this.data[p], this.data[i]] = [this.data[i], this.data[p]];
      i = p;
    }
  }
  pop(): HeapEntry | undefined {
    if (this.data.length === 0) return undefined;
    const top = this.data[0];
    const last = this.data.pop()!;
    if (this.data.length > 0) {
      this.data[0] = last;
      let i = 0;
      const n = this.data.length;
      while (true) {
        const l = (i << 1) + 1;
        const r = l + 1;
        let smallest = i;
        if (l < n && this.data[l].f < this.data[smallest].f) smallest = l;
        if (r < n && this.data[r].f < this.data[smallest].f) smallest = r;
        if (smallest === i) break;
        [this.data[i], this.data[smallest]] = [this.data[smallest], this.data[i]];
        i = smallest;
      }
    }
    return top;
  }
}

export function findNearestGraphNode(graph: RoutingGraphData, localX: number, localZ: number): number {
  let bestIdx = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < graph.nodes.length; i++) {
    const dx = graph.nodes[i][0] - localX;
    const dz = graph.nodes[i][1] - localZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function computeCampusRoute(
  graph: RoutingGraphData,
  from: CatalogItem,
  to: CatalogItem
): ComputedRoute | null {
  const startIdx =
    typeof from.nearest_graph_node === "number"
      ? from.nearest_graph_node
      : findNearestGraphNode(graph, from.local_x, from.local_z);
  const goalIdx =
    typeof to.nearest_graph_node === "number"
      ? to.nearest_graph_node
      : findNearestGraphNode(graph, to.local_x, to.local_z);

  if (startIdx === goalIdx) {
    const n = graph.nodes[startIdx];
    return {
      from,
      to,
      totalDistanceM: 0,
      estimatedWalkMinutes: 0,
      pathPoints: [[n[0], n[1]]],
      turns: [
        {
          index: 0,
          instruction: `Start and destination share the same access node near ${from.name}`,
          roadName: "Campus Access",
          distanceM: 0,
          localX: n[0],
          localZ: n[1],
          lon: n[2],
          lat: n[3],
          turnType: "arrive",
        },
      ],
      disclaimer: graph.disclaimer,
    };
  }

  const numNodes = graph.nodes.length;
  const gScore = new Float64Array(numNodes).fill(Infinity);
  const cameFrom = new Int32Array(numNodes).fill(-1);
  const cameEdgeName: string[] = new Array(numNodes).fill("");
  const cameEdgeLen = new Float64Array(numNodes);
  const closed = new Uint8Array(numNodes);

  const goalX = graph.nodes[goalIdx][0];
  const goalZ = graph.nodes[goalIdx][1];

  const heuristic = (idx: number) =>
    Math.hypot(graph.nodes[idx][0] - goalX, graph.nodes[idx][1] - goalZ);

  gScore[startIdx] = 0;
  const open = new MinHeap();
  open.push({ node: startIdx, f: heuristic(startIdx) });

  let found = false;
  while (open.size > 0) {
    const cur = open.pop()!;
    const u = cur.node;
    if (u === goalIdx) {
      found = true;
      break;
    }
    if (closed[u]) continue;
    closed[u] = 1;

    const adj = graph.edges[u];
    for (let i = 0; i < adj.length; i++) {
      const [v, len, roadName] = adj[i];
      if (closed[v]) continue;
      const tentativeG = gScore[u] + len;
      if (tentativeG < gScore[v]) {
        cameFrom[v] = u;
        cameEdgeName[v] = roadName;
        cameEdgeLen[v] = len;
        gScore[v] = tentativeG;
        open.push({ node: v, f: tentativeG + heuristic(v) });
      }
    }
  }

  if (!found) return null;

  // Reconstruct node path
  const nodePath: number[] = [];
  let curr = goalIdx;
  while (curr !== -1) {
    nodePath.push(curr);
    curr = cameFrom[curr];
  }
  nodePath.reverse();

  const pathPoints: [number, number][] = nodePath.map((idx) => [
    graph.nodes[idx][0],
    graph.nodes[idx][1],
  ]);

  // Build clean turn-by-turn instructions & highlight significant turning points (> 28° deflection or road name change)
  const turns: TurnInstruction[] = [];
  const startNode = graph.nodes[nodePath[0]];
  const firstRoad = cameEdgeName[nodePath[1]] || "Campus Road";
  turns.push({
    index: 0,
    instruction: `Start near ${from.name} onto ${firstRoad}`,
    roadName: firstRoad,
    distanceM: 0,
    localX: startNode[0],
    localZ: startNode[1],
    lon: startNode[2],
    lat: startNode[3],
    turnType: "start",
  });

  let segAccum = 0;
  let activeRoad = firstRoad;

  for (let i = 1; i < nodePath.length - 1; i++) {
    const prevIdx = nodePath[i - 1];
    const curIdx = nodePath[i];
    const nextIdx = nodePath[i + 1];
    segAccum += cameEdgeLen[curIdx];

    const p0 = graph.nodes[prevIdx];
    const p1 = graph.nodes[curIdx];
    const p2 = graph.nodes[nextIdx];
    const v1x = p1[0] - p0[0];
    const v1z = p1[1] - p0[1];
    const v2x = p2[0] - p1[0];
    const v2z = p2[1] - p1[1];
    const len1 = Math.hypot(v1x, v1z);
    const len2 = Math.hypot(v2x, v2z);
    const nextRoad = cameEdgeName[nextIdx] || "Campus Road";

    let angleDeg = 0;
    if (len1 > 0.5 && len2 > 0.5) {
      const dot = (v1x * v2x + v1z * v2z) / (len1 * len2);
      // In X-East, Z-South: cross = v1x * v2z - v1z * v2x -> positive = clockwise = RIGHT turn
      const cross = (v1x * v2z - v1z * v2x) / (len1 * len2);
      angleDeg = (Math.atan2(cross, Math.max(-1, Math.min(1, dot))) * 180) / Math.PI;
    }

    const roadChanged =
      nextRoad !== activeRoad &&
      nextRoad !== "Campus Road" &&
      nextRoad !== "Pedestrian Path";
    const sharpTurn = Math.abs(angleDeg) >= 34 && segAccum >= 18;

    if (sharpTurn || (roadChanged && segAccum >= 15)) {
      let turnType: TurnInstruction["turnType"] = "straight";
      let verb = "Continue";
      if (angleDeg >= 48) {
        turnType = "right";
        verb = "Turn right";
      } else if (angleDeg >= 22) {
        turnType = "slight_right";
        verb = "Bear right";
      } else if (angleDeg <= -48) {
        turnType = "left";
        verb = "Turn left";
      } else if (angleDeg <= -22) {
        turnType = "slight_left";
        verb = "Bear left";
      }

      turns.push({
        index: turns.length,
        instruction: `${verb} onto ${nextRoad}`,
        roadName: nextRoad,
        distanceM: Math.round(segAccum),
        localX: p1[0],
        localZ: p1[1],
        lon: p1[2],
        lat: p1[3],
        turnType,
      });
      segAccum = 0;
      activeRoad = nextRoad;
    }
  }

  segAccum += cameEdgeLen[nodePath[nodePath.length - 1]];
  const endNode = graph.nodes[goalIdx];
  turns.push({
    index: turns.length,
    instruction: `Arrive at ${to.name}`,
    roadName: activeRoad,
    distanceM: Math.round(segAccum),
    localX: endNode[0],
    localZ: endNode[1],
    lon: endNode[2],
    lat: endNode[3],
    turnType: "arrive",
  });

  const totalDistanceM = Math.round(gScore[goalIdx]);
  const estimatedWalkMinutes = Math.max(1, Math.round(totalDistanceM / WALKING_SPEED_MPS / 60));

  return {
    from,
    to,
    totalDistanceM,
    estimatedWalkMinutes,
    pathPoints,
    turns,
    disclaimer: graph.disclaimer,
  };
}
