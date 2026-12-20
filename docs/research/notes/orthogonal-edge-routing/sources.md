# Sources: orthogonal edge routing

Collected 2026-12-18 for [reports/orthogonal-edge-routing.md](../../reports/orthogonal-edge-routing.md). Option names and defaults were read from the official docs or source code on that date, except items marked *unverified*. Re-check before they drive a decision.

The pictures in [img/](img/) were drawn for the report: hand-placed coordinates, not the output of any of these tools.

## Routing engines (fixed nodes)

- **yFiles EdgeRouter**: https://docs.yworks.com/yfiles-html/dguide/polyline_router/ · https://docs.yworks.com/yfiles-html/api/EdgeRouterEdgeDescriptor/ · PenaltySettings: https://docs.yworks.com/yfiles/doc/api-svg/y/layout/router/polyline/PenaltySettings.html
  - routingStyle ORTHOGONAL / OCTILINEAR / CURVED; minimumNodeToEdgeDistance; minimumEdgeDistance; minimumFirst/LastSegmentLength; minimumNodeCornerDistance; monotonicPathRestriction; intermediateRoutingPoints; grid; nodeMargins; port candidates (free / fixed); edge grouping; buses; scope and per-edge policy PATH / PATH_AS_NEEDED / SEGMENTS_AS_NEEDED / IGNORE; maximumDuration; penalty presets BALANCED / EDGE_BENDS / EDGE_CROSSINGS / EDGE_LENGTHS.
- **yFiles ChannelEdgeRouter** (pattern routing + channel distribution): https://docs.yworks.com/yfiles/doc/developers-guide/channel_edge_router.html
- **yFiles BusRouter**: https://docs.yworks.com/yfiles/doc/api/y/layout/router/BusRouter.html
- **libavoid (Adaptagrams)**: https://www.adaptagrams.org/documentation/namespaceAvoid.html
  - segmentPenalty, anglePenalty, crossingPenalty, clusterCrossingPenalty, fixedSharedPathPenalty, portDirectionPenalty, reverseDirectionPenalty, shapeBufferDistance (0), idealNudgingDistance (4); nudgeOrthogonalSegmentsConnectedToShapes, nudgeOrthogonalTouchingColinearSegments, performUnifyingNudgingPreprocessingStep, nudgeSharedPathsWithCommonEndPoint; pins with visible directions and classes; checkpoints; fixed routes; hyperedges.
- **libavoid-js** (WebAssembly, LGPL-2.1-or-later): https://github.com/Aksem/libavoid-js
- **ELK libavoid connector** (edges only): https://eclipse.dev/elk/reference/algorithms/org-eclipse-elk-alg-libavoid.html
- **MSAGL RectilinearEdgeRouter**: https://github.com/microsoft/automatic-graph-layout/blob/master/GraphLayout/MSAGL/Routing/Rectilinear/RectilinearEdgeRouter.cs
  - Padding, CornerFitRadius, EdgeSeparation, BendPenaltyAsAPercentageOfDistance, sparse visibility graph, RouteToCenterOfObstacles, RemoveStaircases.
- **Graphviz `splines=ortho`** (no ports, no edge labels in dot): https://graphviz.org/docs/attrs/splines/

## Layout engines that also move nodes

- **ELK options** (edgeRouting, spacing.edgeEdge / edgeNode, portConstraints, portAlignment, mergeEdges, junctionPoints, selfLoopDistribution / selfLoopOrdering): https://eclipse.dev/elk/reference/options.html
- **yFiles OrthogonalLayout**: https://docs.yworks.com/yfiles-html/dguide/orthogonal_layout/
- **OGDF OrthoLayout**: https://ogdf.github.io/doc/ogdf/classogdf_1_1_ortho_layout.html

## Editors and JS diagram libraries

- **draw.io / mxGraph**: https://jgraph.github.io/mxgraph/docs/js-api/files/util/mxConstants-js.html · https://jgraph.github.io/mxgraph/docs/js-api/files/view/mxEdgeStyle-js.html · https://www.drawio.com/doc/faq/connector-styles · https://www.drawio.com/blog/waypoints-connectors
  - edgeStyle orthogonalEdgeStyle (default) / elbowEdgeStyle + elbow / entityRelationEdgeStyle / segmentEdgeStyle / isometricEdgeStyle / loopEdgeStyle; rounded, arcSize, curved; jettySize (source/target); exitX/Y, entryX/Y, exitDx/Dy, exitPerimeter; portConstraint (+ rotation); jumpStyle arc/gap/sharp/line + jumpSize; orthogonalLoop; **libavoidRouting=1 + libavoidSpacing** (obstacle avoidance via libavoid WASM; a manual waypoint edit clears it).
- **JointJS** routers and connectors: https://docs.jointjs.com/api/routers/ · https://docs.jointjs.com/api/connectors/
  - orthogonal (padding), manhattan (step, padding, maximumLoops, maxAllowedDirectionChange, perpendicular, excludeEnds, start/endDirections, isPointObstacle, fallbackRouter), metro (+45°), rightAngle (margins, source/targetDirection); straight connector cornerType point/cubic/line/gap + cornerRadius; jumpover (arc/gap/cubic).
- **GoJS**: https://gojs.net/latest/intro/links.html · https://gojs.net/latest/intro/connectionPoints.html · https://gojs.net/latest/api/symbols/Link.html
  - routing Normal / Orthogonal / AvoidsNodes; curve JumpOver / JumpGap / Bezier; corner; from/toSpot (side spots spread ends); from/toEndSegmentLength; adjusting None / End / Scale / Stretch; avoidableMargin; resegmentable.
- **Cytoscape.js taxi edges**: https://js.cytoscape.org/#style/taxi-edges (taxi-direction, taxi-turn, taxi-turn-min-distance, taxi-radius)
- **React Flow getSmoothStepPath**: https://reactflow.dev/api-reference/utils/get-smooth-step-path · source: https://github.com/xyflow/xyflow/blob/main/packages/system/src/utils/edges/smoothstep-edge.ts
- **Visio** connector behaviour, layout and routing, line jumps: https://support.microsoft.com/en-au/office/behavior-dialog-box-connector-tab-16edfb07-2122-4609-a60c-3812c4351b8e · https://support.microsoft.com/en-us/visio/add-or-remove-connector-line-jumps
- **Mermaid** curve step / stepBefore / stepAfter: https://mermaid.js.org/syntax/flowchart.html · **PlantUML** linetype ortho: https://plantuml.com/layout-engines

## Papers and write-ups

- Wybrow, Marriott, Stuckey, *Orthogonal Connector Routing*, GD 2009: https://users.monash.edu/~mwybrow/papers/wybrow-gd-2009.pdf
- Wybrow et al., orthogonal hyperedge routing, Diagrams 2012: https://users.monash.edu/~mwybrow/papers/wybrow-diagrams-2012.pdf
- Marriott et al., *Seeing Around Corners* (1-bend visibility graph), Diagrams 2014: https://users.monash.edu/~mwybrow/papers/marriott-diagrams-2014.pdf
- Schulze, Spönemann, von Hanxleden, port constraints in layered drawings, JVLC 2013: https://rtsys.informatik.uni-kiel.de/~biblio/downloads/papers/jvlc13.pdf
- Kiel report 1404, layered hypergraph routing (Sander's routing slots): https://rtsys.informatik.uni-kiel.de/~biblio/downloads/papers/report-1404.pdf
- Hegemann & Wolff, *A simple pipeline for orthogonal graph drawing*, 2023: https://arxiv.org/abs/2309.01671
- Purchase, *Which aesthetic has the greatest effect on human understanding?*, GD 1997: https://doi.org/10.1007/3-540-63938-1_67 *(abstract only)*
- Marriott et al., InfoVis 2012 (summary of the evidence on crossings and bends): https://users.monash.edu/~mwybrow/papers/marriott-infovis-2012.pdf *(snippet only)*
- EditLens (local nudging for interactive speed): https://arxiv.org/pdf/1612.05064 *(snippet only)*
- jose-mdz, orthogonal connector in TypeScript: https://gist.github.com/jose-mdz/4a8894c152383b9d7a870c24a04447e4
- sunsided/connector-routing (Rust, full pipeline): https://github.com/sunsided/connector-routing
- draw.io OrthConnector source (mxEdgeStyle.java): https://cdn.jsdelivr.net/npm/mxgraph-map-fix@3.7.5/java/src/com/mxgraph/view/mxEdgeStyle.java
- Lee algorithm: https://en.wikipedia.org/wiki/Lee_algorithm

## Fitness metrics (added 2026-12-18)

- yFiles EdgeRouterCosts (all cost terms and defaults): https://docs.yworks.com/yfiles-html/api/EdgeRouterCosts.html
- libavoid defaults and cost function: https://raw.githubusercontent.com/mjwybrow/adaptagrams/master/cola/libavoid/router.cpp · https://raw.githubusercontent.com/mjwybrow/adaptagrams/master/cola/libavoid/makepath.cpp
- OGDF LayoutStatistics (numberOfCrossings, numberOfNodeCrossings, numberOfBends, edgeLengths, angles, numberOfNodeOverlaps): https://ogdf.github.io/doc/ogdf/classogdf_1_1_layout_statistics.html
- greadability.js (normalised crossings, crossing angle with ideal 70°, angular resolution): https://github.com/rpgove/greadability
- GLAM (Graph Layout Aesthetic Metrics): https://github.com/VIDILabs/glam
- MSAGL rectilinear path cost (length + bends, bend cost 4 % of distance): https://cdn.jsdelivr.net/npm/@msagl/core@1.1.23/src/routing/rectilinear/SsstRectilinearPath.ts
- JointJS manhattan cost: https://raw.githubusercontent.com/clientIO/joint/master/packages/joint-core/src/routers/manhattan.mjs
- GoJS AvoidsLinksRouter: https://gojs.net/latest/api/symbols/AvoidsLinksRouter.html
- Dunne & Shneiderman 2009, readability metrics and thresholds: https://www.cs.umd.edu/users/ben/papers/Dunne2009Improving.pdf
- Mooney, Purchase, Wybrow, Kobourov, *The Multi-Dimensional Landscape of Graph Drawing Metrics*: https://par.nsf.gov/servlets/purl/10493393 *(exact formulas in supplemental material, not read)*
- Scalable readability evaluation (formulas): https://arxiv.org/html/2411.09809v1
- Purchase 2002, *Metrics for Graph Drawing Aesthetics*: https://research.monash.edu/en/publications/metrics-for-graph-drawing-aesthetics/ *(abstract only)*
- Ware, Purchase, Colpoys, McGill 2002, *Cognitive measurements of graph aesthetics*: https://research.monash.edu/en/publications/cognitive-measurements-of-graph-aesthetics/
- Bennett et al. 2007, aesthetics of graph visualization: https://diglib.eg.org/handle/10.2312/COMPAESTH.COMPAESTH07.057-064 *(abstract only)*
- Not found: a layout-quality API in yFiles, ELK, GoJS or draw.io.

## Kinds of algorithm (added 2026-12-18)

- Wybrow, Marriott, Stuckey 2009, Table 1 timings (C++, 2.53 GHz Core 2 Duo): https://users.monash.edu/~mwybrow/papers/wybrow-gd-2009.pdf
- Wybrow et al. GD 2005, incremental connector routing: https://doi.org/10.1007/11618058_40
- Gladisch et al., EditLens (libavoid too slow per frame at 65/130): https://arxiv.org/abs/1612.05064
- Dwyer & Nachmanson 2009, *Fast edge-routing for large graphs*: https://www.microsoft.com/en-us/research/publication/fast-edge-routing-for-large-graphs/
- Dobkin et al. 1997, *Implementing a general-purpose edge router*: https://doi.org/10.1007/3-540-63938-1_68
- Nachmanson & Chen 2026, sleeve routing: https://arxiv.org/html/2605.17498v1 *(as reported by the research agent; not re-checked)*
- McMurchie & Ebeling 1995, PathFinder: https://doi.org/10.1145/201310.201328
- yFiles EdgeRouter rerouting and time limit: https://docs.yworks.com/yfiles/doc/api/y/layout/router/polyline/EdgeRouter.html · https://docs.yworks.com/yfiles-html/dguide/migration_layout/migration_layout_abort.html
- Bend minimisation (Tamassia; Cornelsen & Karrenbauer): https://en.wikipedia.org/wiki/Bend_minimization · https://jgaa.info/index.php/jgaa/article/download/paper265/2685
- ILP / SAT: https://www.ac.tuwien.ac.at/files/pub/tr0402.pdf · https://arxiv.org/abs/2508.19416
- Mendonça, Araújo, Neta, GECCO 2011 (NSGA-II for orthogonal drawings): https://groups.csail.mit.edu/EVO-DesignOpt/gecco2011Proceedings/proceedings/p925.pdf
- Davidson & Harel 1996, simulated annealing: https://doi.org/10.1145/234535.234538
- Holten & van Wijk 2009, force-directed edge bundling: https://classes.engineering.wustl.edu/cse557/readings/holten-edgebundling.pdf
- Machine learning (crossing reduction by RL, layout by GNN): https://arxiv.org/abs/2509.06108 · https://arxiv.org/abs/2011.00748 · https://arxiv.org/abs/2109.10061
- Not found: published per-frame timings for incremental libavoid; an ILP for orthogonal routing with fixed nodes; a simulated-annealing or ML connector router.
