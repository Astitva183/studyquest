import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useMemo, useRef } from "react";
import type { MapTopic, QuestMap as QM } from "../api/types";
import { sfx } from "../lib/sfx";
import { C } from "./art";
import { H, layoutMap, W, type Node } from "./layout";

type Props = {
  map: QM;
  selected: number | "castle" | null;
  onSelect: (sel: number | "castle", at: { x: number; y: number }) => void;
  preview?: boolean;
};

const STATE_LABEL: Record<string, string> = {
  locked: "locked", open: "ready to fight", in_progress: "in progress", weak: "weak, needs redemption", cleared: "cleared",
};

/** The trail draws itself once per browser session; after that it just appears. */
const DRAWN_KEY = "sq.trailDrawn";

export function QuestMap({ map, selected, onSelect, preview = false }: Props) {
  const uid = useId().replace(/[^a-z0-9]/gi, "");
  const layout = useMemo(() => layoutMap(map, `m${uid}`), [map, uid]);
  const reduce = useReducedMotion();
  const firstDraw = useRef(!preview && !sessionStorage.getItem(DRAWN_KEY) && !reduce);
  useEffect(() => {
    if (!preview && firstDraw.current) sessionStorage.setItem(DRAWN_KEY, "1");
  }, [preview]);
  const svgRef = useRef<SVGSVGElement>(null);

  // The player's banner stands on the first node that still needs work.
  const current = layout.nodes.find((n) => n.topic.state === "weak")
    ?? layout.nodes.find((n) => n.topic.state === "open" || n.topic.state === "in_progress");

  const pick = (sel: number | "castle", e: React.MouseEvent | React.KeyboardEvent) => {
    const rect = (e.currentTarget as Element).getBoundingClientRect();
    sfx.tap();
    onSelect(sel, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };

  const drawDelay = (i: number) => (firstDraw.current ? 0.6 + (i / Math.max(1, layout.nodes.length)) * 2.2 : 0);

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full select-none" role="group" aria-label={`Quest map for ${map.exam.subject}`}>
      <g dangerouslySetInnerHTML={{ __html: layout.staticSvg }} />

      {/* Trail: dashed ink everywhere, solid wax red over the part already conquered. */}
      <defs>
        <mask id={`trail-mask-${uid}`} maskUnits="userSpaceOnUse">
          <motion.path
            d={layout.trail} fill="none" stroke="#fff" strokeWidth={14} strokeLinecap="round"
            initial={{ pathLength: firstDraw.current ? 0 : 1 }} animate={{ pathLength: 1 }}
            transition={{ duration: 3, ease: [0.45, 0, 0.2, 1], delay: 0.4 }}
          />
        </mask>
      </defs>
      <g mask={`url(#trail-mask-${uid})`}>
        <path d={layout.trail} fill="none" stroke={C.ink} strokeWidth={4} strokeLinecap="round" className="dash-trail map-trail" opacity={0.75} />
        {layout.doneTrail && <path d={layout.doneTrail} fill="none" stroke={C.done} strokeWidth={5.5} strokeLinecap="round" className="map-done" />}
      </g>

      <g dangerouslySetInnerHTML={{ __html: layout.fogSvg }} />

      {/* Region names */}
      {layout.islands.map((isl) => (
        <g key={isl.world.id}>
          <text x={isl.cx} y={isl.labelY} textAnchor="middle" fontFamily="Cinzel Decorative, serif" fontWeight={700} fontSize={28} fill={C.label} className="ink-halo map-label">
            {isl.world.name}
          </text>
          {!isl.world.open && (
            <text x={isl.cx} y={isl.labelY + 26} textAnchor="middle" fontFamily="Spectral, serif" fontStyle="italic" fontSize={19} fill={C.wax} className="ink-halo">
              Opens at level {isl.world.unlockLevel}
            </text>
          )}
        </g>
      ))}

      {/* Start */}
      <text x={layout.start.x + 50} y={layout.start.y + 46} fontFamily="Spectral, serif" fontStyle="italic" fontSize={20} fill={C.label} className="ink-halo">Set sail</text>

      {/* Exam castle: the final boss */}
      <g
        role="button" tabIndex={0} aria-label={`Exam Castle, final boss. ${map.finalBossOpen ? "Gates open" : "Gates closed"}`}
        onClick={(e) => pick("castle", e)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), pick("castle", e))}
        className="cursor-pointer outline-none [&:focus-visible_.focus-ring]:opacity-100"
      >
        <circle cx={layout.castle.x} cy={layout.castle.y - 10} r={110} fill="transparent" />
        <circle className="focus-ring opacity-0" cx={layout.castle.x} cy={layout.castle.y - 10} r={108} fill="none" stroke={C.gilt} strokeWidth={4} />
        {map.finalBossOpen && (
          <motion.circle cx={layout.castle.x} cy={layout.castle.y - 10} r={100} fill="none" stroke={C.gilt} strokeWidth={4}
            animate={{ opacity: [0.2, 0.9, 0.2] }} transition={{ duration: 2.4, repeat: Infinity }} />
        )}
        {selected === "castle" && <circle cx={layout.castle.x} cy={layout.castle.y - 10} r={116} fill="none" stroke={C.wax} strokeWidth={3} strokeDasharray="6 8" className="spin-slow" />}
        <text x={layout.castle.x} y={layout.castle.y + 112} textAnchor="middle" fontFamily="Cinzel Decorative, serif" fontWeight={700} fontSize={26} fill={C.label} className="ink-halo map-label">Exam Castle</text>
      </g>

      {/* Nodes */}
      {layout.nodes.map((nd) => (
        <MapNode key={nd.topic.id} node={nd} selected={selected === nd.topic.id} delay={drawDelay(nd.index)} onPick={pick}
          labelAbove={nd !== current && nd.topic.position % 2 === 1} />
      ))}

      {current && <PlayerBanner x={current.x} y={current.y} delay={firstDraw.current ? 3.4 : 0.1} />}
    </svg>
  );
}

function MapNode({ node, selected, delay, onPick, labelAbove }: { node: Node; selected: boolean; delay: number; labelAbove: boolean; onPick: (id: number, e: React.MouseEvent | React.KeyboardEvent) => void }) {
  const { topic: t, x, y } = node;
  const locked = t.state === "locked";
  const label = `${t.name}, ${STATE_LABEL[t.state]}${t.reviewDue ? ", review due" : ""}`;
  return (
    <motion.g
      role="button" tabIndex={0} aria-label={label} aria-pressed={selected}
      onClick={(e) => onPick(t.id, e)} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPick(t.id, e))}
      className="cursor-pointer outline-none [&:focus-visible_.focus-ring]:opacity-100"
      initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, type: "spring", stiffness: 380, damping: 18 }}
      style={{ transformOrigin: `${x}px ${y}px`, transformBox: "view-box" }}
      whileHover={{ scale: 1.12 }} whileTap={{ scale: 0.94 }}
    >
      <circle cx={x} cy={y} r={42} fill="transparent" />
      <circle className="focus-ring opacity-0" cx={x} cy={y} r={36} fill="none" stroke={C.gilt} strokeWidth={4} />
      {selected && <circle cx={x} cy={y} r={38} fill="none" stroke={C.wax} strokeWidth={3} strokeDasharray="6 7" className="spin-slow" />}
      <NodeSeal topic={t} x={x} y={y} />
      {t.reviewDue && !locked && (
        <g className="bob">
          <circle cx={x + 22} cy={y - 22} r={11} fill={C.review} stroke={C.ink} strokeWidth={2} />
          <text x={x + 22} y={y - 17.5} textAnchor="middle" fontFamily="Silkscreen, monospace" fontSize={13} fill="#1E2340">!</text>
        </g>
      )}
      <text x={x} y={labelAbove ? y - 38 : y + 50} textAnchor="middle" fontFamily="Spectral, serif" fontStyle="italic" fontWeight={600} fontSize={21}
        fill={locked ? C.locked : C.label} className="ink-halo">
        {t.name}
      </text>
    </motion.g>
  );
}

function NodeSeal({ topic: t, x, y }: { topic: MapTopic; x: number; y: number }) {
  switch (t.state) {
    case "cleared":
      return (
        <g>
          <circle cx={x} cy={y} r={23} fill={C.done} stroke={C.ink} strokeWidth={2} />
          <circle cx={x} cy={y} r={17} fill="none" stroke={C.gilt} strokeWidth={1.6} strokeDasharray="2 3" />
          <path d={`M${x - 9},${y} l6,7 l12,-14`} fill="none" stroke={C.check} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "weak":
      return (
        <g className="flicker">
          <circle cx={x} cy={y} r={23} fill={C.weak} stroke={C.ink} strokeWidth={2} />
          <path d={`M${x - 4},${y - 23} l5,10 l-6,7 l7,8 l-3,10 M${x + 1},${y - 6} l10,-4`} fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" />
          <motion.circle cx={x} cy={y} r={23} fill="none" stroke={C.weak} strokeWidth={3}
            animate={{ r: [23, 38], opacity: [0.8, 0] }} transition={{ duration: 1.4, repeat: Infinity }} />
        </g>
      );
    case "open":
    case "in_progress":
      return (
        <g>
          <motion.circle cx={x} cy={y} r={22} fill="none" stroke={C.gilt} strokeWidth={3}
            animate={{ r: [22, 40], opacity: [0.9, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }} />
          <circle cx={x} cy={y} r={20} fill={t.state === "open" ? C.gilt : C.paper} stroke={C.ink} strokeWidth={2.4} />
          {t.state === "in_progress" && <path d={`M${x},${y - 20} A20,20 0 0,1 ${x},${y + 20} Z`} fill={C.gilt} />}
          <circle cx={x} cy={y} r={27} fill="none" stroke={C.wax} strokeWidth={2} strokeDasharray="4 5" />
        </g>
      );
    default:
      return (
        <g>
          <circle cx={x} cy={y} r={14} fill={C.paper} stroke={C.ink} strokeWidth={2.2} opacity={0.9} />
          <rect x={x - 5} y={y - 2} width={10} height={8} rx={1.5} fill={C.ink} opacity={0.75} />
          <path d={`M${x - 3},${y - 2} v-3 a3,3 0 0,1 6,0 v3`} fill="none" stroke={C.ink} strokeWidth={1.6} opacity={0.75} />
        </g>
      );
  }
}

/** A little pennant on a pole that marks where the player is on the trail. */
function PlayerBanner({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <motion.g data-player-banner initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay, type: "spring", stiffness: 260, damping: 14 }} pointerEvents="none">
      <circle cx={x} cy={y} r={1} fill="none" data-player-anchor />
      <g className="bob">
        <path d={`M${x + 18},${y - 18} l0,-58`} stroke={C.ink} strokeWidth={3} strokeLinecap="round" />
        <path d={`M${x + 19},${y - 76} q22,6 34,0 q-8,10 0,20 q-14,6 -34,0 Z`} fill={C.wax} stroke={C.ink} strokeWidth={2} />
        <circle cx={x + 18} cy={y - 78} r={3.5} fill={C.gilt} stroke={C.ink} strokeWidth={1.5} />
      </g>
    </motion.g>
  );
}
