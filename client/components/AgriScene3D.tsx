import React, { useRef, useState } from 'react';

interface AgriScene3DProps {
  compact?: boolean;
}

/**
 * Lightweight, GPU-accelerated CSS 3D + layered isometric SVG agriculture diorama.
 * Zero WebGL/Three.js bloat so it stays fast on rural 4G and safe in Android WebView.
 * Purely decorative (aria-hidden) and honors prefers-reduced-motion.
 */
export function AgriScene3D({ compact = false }: AgriScene3DProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, active: false });

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Number((-py * 12).toFixed(2)),
      ry: Number((px * 14).toFixed(2)),
      active: true,
    });
  }

  function handlePointerLeave() {
    setTilt({ rx: 0, ry: 0, active: false });
  }

  return (
    <div
      ref={stageRef}
      className={`ks-agri3d-wrap ${compact ? 'ks-agri3d-compact' : ''}`}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
    >
      <div
        className="ks-agri3d-stage"
        data-tilting={tilt.active}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
        }}
      >
        {/* Back Z-layer: Soft Glowing Sun / Moon + Orbital Aura */}
        <div className="ks-agri3d-layer ks-agri3d-sky">
          <div className="ks-agri3d-sun">
            <span className="ks-agri3d-sun-ring" />
          </div>
          <svg className="ks-agri3d-cloud ks-agri3d-cloud-a" viewBox="0 0 80 34" fill="none">
            <path
              d="M18 28h44a10 10 0 0 0 1-19.95A15 15 0 0 0 34 6a12 12 0 0 0-12 10.5A8 8 0 0 0 18 28Z"
              fill="currentColor"
            />
          </svg>
          <svg className="ks-agri3d-cloud ks-agri3d-cloud-b" viewBox="0 0 68 28" fill="none">
            <path
              d="M15 24h38a8 8 0 0 0 0-16 12 12 0 0 0-22-4A9 9 0 0 0 15 24Z"
              fill="currentColor"
            />
          </svg>
        </div>

        {/* Ground Ambient Shadow */}
        <div className="ks-agri3d-shadow" />

        {/* Base Z-layer: Isometric 3D Terraced Farmland & Irrigation Canal */}
        <div className="ks-agri3d-layer ks-agri3d-island">
          <svg className="ks-agri3d-svg" viewBox="0 0 340 215" fill="none">
            <defs>
              <linearGradient id="ks-soil-left" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--soil-left-top)" />
                <stop offset="100%" stopColor="var(--soil-left-bot)" />
              </linearGradient>
              <linearGradient id="ks-soil-right" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--soil-right-top)" />
                <stop offset="100%" stopColor="var(--soil-right-bot)" />
              </linearGradient>
              <linearGradient id="ks-field-top" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--field-top-a)" />
                <stop offset="100%" stopColor="var(--field-top-b)" />
              </linearGradient>
              <linearGradient id="ks-canal-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="var(--canal-a)" />
                <stop offset="100%" stopColor="var(--canal-b)" />
              </linearGradient>
            </defs>

            {/* Thick 3D Earth Block - Left & Right Cutaway Faces */}
            <path d="M24 118 L170 186 L170 206 L24 138 Z" fill="url(#ks-soil-left)" />
            <path d="M170 186 L316 118 L316 138 L170 206 Z" fill="url(#ks-soil-right)" />
            {/* Soil Stratum Lines */}
            <path d="M24 129 L170 197 L316 129" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />

            {/* Isometric Top Field Surface */}
            <path d="M170 50 L316 118 L170 186 L24 118 Z" fill="url(#ks-field-top)" />

            {/* Furrow / Ploughed Terrace Rows (left plot) */}
            <path d="M64 118 L142 155" stroke="var(--furrow-line)" strokeWidth="5" strokeLinecap="round" />
            <path d="M84 108 L162 145" stroke="var(--furrow-line)" strokeWidth="5" strokeLinecap="round" />
            <path d="M104 98 L182 135" stroke="var(--furrow-line)" strokeWidth="5" strokeLinecap="round" />
            <path d="M124 88 L202 125" stroke="var(--furrow-line)" strokeWidth="5" strokeLinecap="round" />

            {/* Golden Harvest Plot Highlight (right rear terrace) */}
            <path d="M192 64 L290 110 L238 134 L140 88 Z" fill="var(--harvest-patch)" opacity="0.58" />
            <path d="M168 86 L246 122" stroke="var(--harvest-line)" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M188 76 L266 112" stroke="var(--harvest-line)" strokeWidth="3.5" strokeLinecap="round" />

            {/* Gently Flowing Irrigation Canal Cutting Diagonally */}
            <path
              d="M128 70 L274 138 L254 148 L108 80 Z"
              fill="url(#ks-canal-grad)"
              opacity="0.92"
            />
            <path
              className="ks-agri3d-water-flow"
              d="M126 74 L264 140"
              stroke="rgba(255,255,255,0.68)"
              strokeWidth="2.4"
              strokeDasharray="10 12"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Mid Z-layer: Swaying 3D Wheat / Paddy Crops */}
        <div className="ks-agri3d-layer ks-agri3d-crops">
          {/* Cluster 1 (Left Foreground) */}
          <svg className="ks-crop ks-crop-1" viewBox="0 0 38 66" fill="none">
            <path d="M19 64 Q16 40 12 18" stroke="var(--crop-stem)" strokeWidth="3" strokeLinecap="round" />
            <path d="M19 64 Q22 36 27 12" stroke="var(--crop-stem)" strokeWidth="3" strokeLinecap="round" />
            <path d="M19 64 Q19 42 19 20" stroke="var(--crop-stem-alt)" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="11" cy="14" rx="4.2" ry="8" transform="rotate(-18 11 14)" fill="var(--wheat-gold)" />
            <ellipse cx="27" cy="10" rx="4.2" ry="8" transform="rotate(16 27 10)" fill="var(--wheat-gold)" />
            <ellipse cx="19" cy="18" rx="3.6" ry="7" fill="var(--wheat-light)" />
          </svg>

          {/* Cluster 2 (Center-Left) */}
          <svg className="ks-crop ks-crop-2" viewBox="0 0 38 66" fill="none">
            <path d="M19 64 Q14 40 11 22" stroke="var(--crop-stem-alt)" strokeWidth="3" strokeLinecap="round" />
            <path d="M19 64 Q24 38 28 16" stroke="var(--crop-stem)" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="10" cy="18" rx="4" ry="7.5" transform="rotate(-22 10 18)" fill="var(--wheat-light)" />
            <ellipse cx="28" cy="12" rx="4" ry="7.5" transform="rotate(18 28 12)" fill="var(--wheat-gold)" />
            <path d="M17 48 C10 43 6 42 3 44" stroke="var(--crop-stem)" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M21 44 C29 39 33 38 35 41" stroke="var(--crop-stem)" strokeWidth="2.6" strokeLinecap="round" />
          </svg>

          {/* Cluster 3 (Rear Right Harvest Stalks) */}
          <svg className="ks-crop ks-crop-3" viewBox="0 0 38 66" fill="none">
            <path d="M19 64 Q16 38 14 14" stroke="var(--crop-stem)" strokeWidth="3" strokeLinecap="round" />
            <path d="M19 64 Q23 36 28 18" stroke="var(--crop-stem-alt)" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="14" cy="10" rx="4.2" ry="8" transform="rotate(-10 14 10)" fill="var(--wheat-gold)" />
            <ellipse cx="28" cy="14" rx="4" ry="7.5" transform="rotate(22 28 14)" fill="var(--wheat-light)" />
          </svg>

          {/* Cluster 4 (Right Sprouts) */}
          <svg className="ks-crop ks-crop-4" viewBox="0 0 36 48" fill="none">
            <path d="M18 46 V18" stroke="var(--crop-stem)" strokeWidth="3" strokeLinecap="round" />
            <path d="M18 30 C10 28 6 21 6 15 C12 15 16 20 18 30 Z" fill="var(--sprout-leaf)" />
            <path d="M18 25 C26 23 30 16 30 10 C24 10 20 15 18 25 Z" fill="var(--sprout-leaf-alt)" />
          </svg>
        </div>

        {/* Elevated Z-layer: Friendly Stylized Indian Farmer Character */}
        <div className="ks-agri3d-layer ks-agri3d-farmer">
          <svg className="ks-farmer-svg" viewBox="0 0 76 112" fill="none">
            {/* Soft contact shadow on terrace */}
            <ellipse cx="36" cy="104" rx="20" ry="6" fill="rgba(0,0,0,0.2)" />
            {/* Legs / Dhoti */}
            <path d="M27 72 L24 98 L33 98 L35 76 L38 98 L47 98 L44 72 Z" fill="#F8FAFC" />
            {/* Kurta / Torso */}
            <path d="M23 44 C23 38 49 38 49 44 L47 75 L25 75 Z" fill="var(--accent)" />
            {/* Scarf / Gamcha */}
            <path d="M27 42 Q36 53 45 42 L46 58 Q40 50 38 56 L33 50 Z" fill="#F59E0B" opacity="0.92" />
            {/* Arm holding wooden staff / grain bundle */}
            <path d="M47 46 L59 60" stroke="#D19A6B" strokeWidth="5.5" strokeLinecap="round" />
            <path d="M24 46 L15 59" stroke="#D19A6B" strokeWidth="5.5" strokeLinecap="round" />
            {/* Sheaf of Golden Wheat in Right Hand */}
            <g className="ks-farmer-sheaf">
              <path d="M58 58 L64 34" stroke="var(--crop-stem)" strokeWidth="2.8" strokeLinecap="round" />
              <ellipse cx="64" cy="30" rx="5" ry="9" transform="rotate(14 64 30)" fill="var(--wheat-gold)" />
              <ellipse cx="59" cy="34" rx="3.8" ry="7" transform="rotate(-12 59 34)" fill="var(--wheat-light)" />
            </g>
            {/* Head */}
            <circle cx="36" cy="28" r="10.5" fill="#D19A6B" />
            {/* Subtle Smile */}
            <path d="M33 31.5 Q36 34 39 31.5" stroke="#5C3A21" strokeWidth="1.6" strokeLinecap="round" />
            {/* Crisp Indian Pagri / Turban */}
            <path d="M23 24 C23 12 49 12 49 24 C45 19 27 19 23 24 Z" fill="#F59E0B" />
            <path d="M24 23 Q36 16 48 23" stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>

        {/* High Z-layer: Floating 3D Land-Record Scan Card */}
        <div className="ks-agri3d-layer ks-agri3d-scan-card-wrap">
          <div className="ks-agri3d-scan-card">
            <div className="ks-scan-mini-header">
              <span className="ks-scan-mini-dot" />
              <span className="ks-scan-mini-bar" />
            </div>
            <div className="ks-scan-mini-line w-full" />
            <div className="ks-scan-mini-line w-3/4" />
            <div className="ks-scan-mini-check">
              <svg viewBox="0 0 16 16" fill="none">
                <path d="M3.5 8.2L6.7 11.4L12.8 4.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <span className="ks-scan-mini-beam" />
          </div>
        </div>

        {/* Floating Golden Pollen / Dew Motes */}
        <span className="ks-mote ks-mote-1" />
        <span className="ks-mote ks-mote-2" />
        <span className="ks-mote ks-mote-3" />
        <span className="ks-mote ks-mote-4" />
      </div>
    </div>
  );
}
