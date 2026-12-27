import React, { useState } from 'react';
import { Leaf } from 'lucide-react';
import { BotanicalArtKey, Plant } from '../types';

interface BotanicalSvgProps {
  artKey: BotanicalArtKey;
  palette: Plant['palette'];
  isNight: boolean;
  hasFlowers: boolean;
  className?: string;
}

/**
 * Custom illustrated botanical artwork for every plant variety.
 * Blossoms smoothly fold/close in Night Mode!
 */
export const BotanicalSvg: React.FC<BotanicalSvgProps> = ({
  artKey,
  palette,
  isNight,
  hasFlowers,
  className = 'w-full h-full',
}) => {
  const bg = isNight ? palette.bgDark : palette.bg;
  const flowerScale = isNight ? 'scale(0.55) translateY(8px)' : 'scale(1)';
  const flowerStyle: React.CSSProperties = {
    transformBox: 'fill-box',
    transformOrigin: 'center bottom',
    transition: 'transform 0.7s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.6s ease',
    transform: flowerScale,
    opacity: isNight ? 0.78 : 1,
  };

  const renderPot = (variant: 'classic' | 'round' | 'shallow' | 'tall' = 'classic') => {
    if (variant === 'shallow') {
      return (
        <g>
          <ellipse cx="100" cy="176" rx="44" ry="8" fill="rgba(17,45,33,0.16)" />
          <path d="M54 148 H146 L138 173 C137 177 132 180 126 180 H74 C68 180 63 177 62 173 Z" fill={palette.pot} />
          <rect x="50" y="142" width="100" height="8" rx="4" fill={palette.pot} />
          <rect x="50" y="142" width="100" height="4" rx="2" fill="rgba(255,255,255,0.22)" />
        </g>
      );
    }
    if (variant === 'round') {
      return (
        <g>
          <ellipse cx="100" cy="180" rx="34" ry="7" fill="rgba(17,45,33,0.16)" />
          <path d="M68 136 H132 C142 152 138 176 118 180 H82 C62 176 58 152 68 136 Z" fill={palette.pot} />
          <path d="M68 136 H132 L134 142 H66 Z" fill="rgba(255,255,255,0.22)" />
        </g>
      );
    }
    if (variant === 'tall') {
      return (
        <g>
          <ellipse cx="100" cy="182" rx="32" ry="7" fill="rgba(17,45,33,0.16)" />
          <path d="M68 124 H132 L123 180 H77 Z" fill={palette.pot} />
          <rect x="64" y="120" width="72" height="9" rx="4" fill={palette.pot} />
          <rect x="64" y="120" width="72" height="3.5" rx="2" fill="rgba(255,255,255,0.24)" />
        </g>
      );
    }
    return (
      <g>
        <ellipse cx="100" cy="181" rx="36" ry="7" fill="rgba(17,45,33,0.16)" />
        <path d="M64 134 H136 L127 179 C126 181 124 182 121 182 H79 C76 182 74 181 73 179 Z" fill={palette.pot} />
        <rect x="59" y="127" width="82" height="10" rx="4" fill={palette.pot} />
        <rect x="59" y="127" width="82" height="4" rx="2" fill="rgba(255,255,255,0.25)" />
      </g>
    );
  };

  const renderFoliage = () => {
    switch (artKey) {
      case 'monstera':
      case 'pink_princess':
        return (
          <g>
            <path d="M100 132 C98 100 72 80 62 66" stroke={palette.leafDark} strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M100 132 C104 96 128 74 140 62" stroke={palette.leafDark} strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d="M100 132 L100 54" stroke={palette.leafDark} strokeWidth="4.5" fill="none" strokeLinecap="round" />
            {/* Left leaf */}
            <path d="M62 68 C40 62 34 88 54 102 C66 108 78 96 74 78 Z" fill={palette.leaf} />
            {artKey === 'pink_princess' && <path d="M62 68 C48 64 42 78 52 90 L64 78 Z" fill={palette.accent} opacity="0.9" />}
            {/* Right leaf */}
            <path d="M138 64 C162 56 168 84 146 98 C134 104 122 92 126 74 Z" fill={palette.leaf} />
            {artKey === 'pink_princess' && <path d="M138 64 C150 62 158 76 146 88 L134 76 Z" fill={palette.accent} opacity="0.88" />}
            {/* Center large leaf */}
            <path d="M100 24 C66 36 62 82 100 96 C138 82 134 36 100 24 Z" fill={palette.leaf} />
            <path d="M100 26 V94" stroke={palette.bg} strokeWidth="2.2" opacity="0.35" />
            {artKey === 'monstera' ? (
              <g fill={bg}>
                <rect x="74" y="48" width="16" height="4.5" rx="2.2" transform="rotate(-18 74 48)" />
                <rect x="71" y="64" width="18" height="4.5" rx="2.2" transform="rotate(-12 71 64)" />
                <rect x="110" y="50" width="16" height="4.5" rx="2.2" transform="rotate(18 110 50)" />
                <rect x="112" y="66" width="17" height="4.5" rx="2.2" transform="rotate(12 112 66)" />
              </g>
            ) : (
              <path d="M100 28 C122 40 124 68 100 84 Z" fill={palette.accent} opacity="0.86" />
            )}
          </g>
        );
      case 'snake':
        return (
          <g>
            <path d="M78 134 C66 96 68 58 76 34 C84 58 88 94 86 134 Z" fill={palette.leafDark} />
            <path d="M78 134 C66 96 68 58 76 34" stroke={palette.accent} strokeWidth="3.5" fill="none" />
            <path d="M118 134 C128 92 130 56 122 30 C112 56 110 92 112 134 Z" fill={palette.leafDark} />
            <path d="M122 30 C130 56 128 92 118 134" stroke={palette.accent} strokeWidth="3.5" fill="none" />
            <path d="M92 134 C84 88 90 42 100 18 C110 42 116 88 108 134 Z" fill={palette.leaf} />
            <path d="M92 134 C84 88 90 42 100 18 C110 42 116 88 108 134" stroke={palette.accent} strokeWidth="3.2" fill="none" />
            {[46, 66, 86, 106].map((y) => (
              <path key={y} d={`M88 ${y} Q100 ${y - 6} 112 ${y}`} stroke={palette.leafDark} strokeWidth="3" fill="none" opacity="0.45" />
            ))}
          </g>
        );
      case 'pothos':
      case 'string_pearls':
        return (
          <g>
            <path d="M84 128 C64 114 54 134 52 162" stroke={palette.leafDark} strokeWidth="3" fill="none" />
            <path d="M116 128 C140 116 150 138 148 168" stroke={palette.leafDark} strokeWidth="3" fill="none" />
            <path d="M100 126 C98 92 84 68 74 52 C92 50 110 64 106 96" stroke={palette.leafDark} strokeWidth="3" fill="none" />
            {artKey === 'string_pearls' ? (
              <g fill={palette.leaf}>
                {[[58,130],[54,142],[52,154],[54,166],[134,126],[142,138],[146,150],[146,162],[144,172],[88,118],[98,108],[108,116],[100,124],[78,124],[120,122]].map(([cx,cy], i) => (
                  <g key={i}>
                    <circle cx={cx} cy={cy} r={6.5} fill={i % 2 === 0 ? palette.leaf : palette.accent} opacity={i % 2 === 0 ? 1 : 0.72} />
                    <circle cx={cx - 2} cy={cy - 2} r={2} fill="#fff" opacity="0.35" />
                  </g>
                ))}
              </g>
            ) : (
              <g>
                {[
                  [68, 92, -30, 1],
                  [96, 62, 10, 1.15],
                  [126, 86, 38, 1],
                  [56, 134, -120, 0.9],
                  [48, 158, -145, 0.85],
                  [142, 140, 120, 0.9],
                  [146, 166, 145, 0.82],
                  [98, 104, -5, 1.1],
                ].map(([x, y, rot, s], idx) => (
                  <g key={idx} transform={`translate(${x},${y}) rotate(${rot}) scale(${s})`}>
                    <path d="M0 -18 C14 -6 16 14 0 18 C-16 14 -14 -6 0 -18 Z" fill={idx % 3 === 0 ? palette.accent : palette.leaf} />
                    <path d="M0 -14 V15" stroke={palette.leafDark} strokeWidth="1.5" opacity="0.45" />
                  </g>
                ))}
              </g>
            )}
          </g>
        );
      case 'echeveria':
        return (
          <g>
            {[0, 45, 90, 135, 180, 225, 270, 315].map((ang) => (
              <ellipse
                key={ang}
                cx="100"
                cy="98"
                rx="16"
                ry="32"
                fill={ang % 90 === 0 ? palette.leaf : palette.leafDark}
                transform={`rotate(${ang} 100 116)`}
                opacity="0.92"
              />
            ))}
            {[22, 82, 142, 202, 262, 322].map((ang) => (
              <ellipse
                key={ang}
                cx="100"
                cy="104"
                rx="11"
                ry="22"
                fill={palette.accent}
                opacity="0.45"
                transform={`rotate(${ang} 100 116)`}
              />
            ))}
            <circle cx="100" cy="116" r="10" fill={palette.accent} opacity="0.85" />
          </g>
        );
      case 'cactus':
        return (
          <g>
            <rect x="82" y="64" width="36" height="72" rx="18" fill={palette.leaf} />
            <rect x="52" y="42" width="26" height="48" rx="13" fill={palette.leaf} transform="rotate(-24 65 66)" />
            <rect x="122" y="38" width="26" height="50" rx="13" fill={palette.leafDark} transform="rotate(24 135 63)" />
            {[[92,82],[108,86],[98,98],[90,112],[108,116],[62,56],[66,70],[134,54],[136,70]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="2.6" fill={palette.accent} />
            ))}
            <g style={flowerStyle}>
              <circle cx="138" cy="34" r="9" fill="#FF7FA8" />
              <circle cx="138" cy="34" r="4" fill="#FFD166" />
            </g>
          </g>
        );
      case 'aloe':
        return (
          <g>
            {[-48, -28, -10, 10, 28, 48].map((rot, idx) => (
              <path
                key={rot}
                d="M100 132 C89 98 92 52 100 22 C108 52 111 98 100 132 Z"
                fill={idx % 2 === 0 ? palette.leaf : palette.leafDark}
                transform={`rotate(${rot} 100 132) scale(${1 - Math.abs(rot) * 0.004})`}
              />
            ))}
            {[-12, 12].map((rot) => (
              <path
                key={`i-${rot}`}
                d="M100 132 C95 104 97 70 100 44 C103 70 105 104 100 132 Z"
                fill={palette.accent}
                opacity="0.35"
                transform={`rotate(${rot} 100 132)`}
              />
            ))}
          </g>
        );
      case 'orchid':
      case 'anthurium':
      case 'peace_lily':
      case 'hibiscus':
      case 'jasmine':
      case 'marigold':
      case 'lavender':
        return (
          <g>
            {/* Base green leaves */}
            <path d="M100 130 C72 118 52 126 48 102 C68 96 88 108 100 130 Z" fill={palette.leafDark} />
            <path d="M100 130 C128 118 148 126 152 102 C132 96 112 108 100 130 Z" fill={palette.leaf} />
            <path d="M100 130 C84 102 88 68 100 46" stroke={palette.leafDark} strokeWidth="4" fill="none" strokeLinecap="round" />
            {artKey === 'lavender' ? (
              <g style={flowerStyle}>
                {[-32, -16, 0, 16, 32].map((dx, i) => (
                  <g key={dx} transform={`translate(${100 + dx}, ${82 + Math.abs(dx) * 0.4}) rotate(${dx * 0.6})`}>
                    <line x1="0" y1="52" x2="0" y2="-28" stroke={palette.leaf} strokeWidth="3" />
                    {[-22, -12, -2, 8].map((y, j) => (
                      <ellipse key={j} cx={j % 2 === 0 ? -4 : 4} cy={y} rx="5.5" ry="7" fill={i % 2 === 0 ? palette.accent : '#9D84E8'} />
                    ))}
                  </g>
                ))}
              </g>
            ) : artKey === 'peace_lily' ? (
              <g>
                <path d="M100 128 L76 74" stroke={palette.leafDark} strokeWidth="3" />
                <path d="M100 128 L124 68" stroke={palette.leafDark} strokeWidth="3" />
                <g style={flowerStyle}>
                  <path d="M100 22 C122 34 120 72 100 76 C80 72 78 34 100 22 Z" fill={palette.accent} />
                  <rect x="97" y="42" width="6" height="24" rx="3" fill="#E8D86B" />
                  <path d="M74 48 C90 54 90 80 76 84 C62 80 62 54 74 48 Z" fill={palette.accent} opacity="0.92" />
                  <path d="M126 42 C142 48 142 74 126 78 C112 74 112 48 126 42 Z" fill={palette.accent} opacity="0.95" />
                </g>
              </g>
            ) : (
              <g style={flowerStyle}>
                {[[100, 46, 1.1], [70, 68, 0.85], [130, 64, 0.9]].map(([cx, cy, sc], idx) => (
                  <g key={idx} transform={`translate(${cx},${cy}) scale(${sc})`}>
                    {[0, 72, 144, 216, 288].map((a) => (
                      <ellipse key={a} cx="0" cy="-14" rx="10" ry="15" fill={palette.accent} transform={`rotate(${a})`} opacity={idx === 0 ? 1 : 0.9} />
                    ))}
                    <circle cx="0" cy="0" r="6" fill={artKey === 'jasmine' ? '#FFE27A' : '#FFD166'} />
                  </g>
                ))}
              </g>
            )}
          </g>
        );
      case 'bonsai':
        return (
          <g>
            <path d="M98 144 C104 120 78 106 94 82 C108 62 122 60 112 44" stroke="#6E4E37" strokeWidth="13" fill="none" strokeLinecap="round" />
            <path d="M92 102 C74 96 66 86 58 76" stroke="#6E4E37" strokeWidth="7" fill="none" strokeLinecap="round" />
            <ellipse cx="62" cy="68" rx="30" ry="16" fill={palette.leafDark} />
            <ellipse cx="114" cy="48" rx="38" ry="20" fill={palette.leaf} />
            <ellipse cx="122" cy="42" rx="20" ry="12" fill={palette.accent} opacity="0.35" />
          </g>
        );
      case 'fern':
        return (
          <g>
            {[-58, -36, -18, 0, 18, 36, 58].map((rot, idx) => (
              <g key={rot} transform={`rotate(${rot} 100 130)`}>
                <path d="M100 130 C96 90 100 54 100 26" stroke={palette.leafDark} strokeWidth="2.5" fill="none" />
                {[40, 56, 72, 88, 104].map((y) => (
                  <g key={y}>
                    <ellipse cx="90" cy={y} rx="12" ry="4.5" fill={idx % 2 === 0 ? palette.leaf : palette.leafDark} transform={`rotate(-18 90 ${y})`} />
                    <ellipse cx="110" cy={y} rx="12" ry="4.5" fill={idx % 2 === 0 ? palette.leaf : palette.leafDark} transform={`rotate(18 110 ${y})`} />
                  </g>
                ))}
              </g>
            ))}
          </g>
        );
      case 'bamboo':
        return (
          <g>
            {[78, 100, 122].map((x, i) => (
              <g key={x}>
                <rect x={x - 7} y={38 + (i === 1 ? -14 : 8)} width="14" height={100 - (i === 1 ? -14 : 8)} rx="5" fill={i === 1 ? palette.leaf : palette.leafDark} />
                {[58, 82, 106].map((y) => (
                  <line key={y} x1={x - 8} y1={y} x2={x + 8} y2={y} stroke={palette.accent} strokeWidth="2.5" opacity="0.65" />
                ))}
                <path d={`M${x} ${42 + (i === 1 ? -12 : 8)} C${x - 18} 20 ${x - 32} 28 ${x - 34} 16 C${x - 16} 12 ${x - 4} 24 ${x} 38 Z`} fill={palette.accent} opacity="0.8" />
                <path d={`M${x} ${42 + (i === 1 ? -12 : 8)} C${x + 18} 20 ${x + 32} 28 ${x + 34} 16 C${x + 16} 12 ${x + 4} 24 ${x} 38 Z`} fill={palette.leaf} />
              </g>
            ))}
          </g>
        );
      case 'palm_supari':
        return (
          <g>
            {/* Slender ringed Supari / Areca nut palm trunk */}
            <path d="M100 132 L100 54" stroke="#8C9B68" strokeWidth="10" strokeLinecap="round" />
            {[70, 84, 98, 112, 124].map((y) => (
              <line key={y} x1="94" y1={y} x2="106" y2={y} stroke="#5F6D42" strokeWidth="2" />
            ))}
            {/* Crown shaft */}
            <rect x="93" y="46" width="14" height="18" rx="6" fill={palette.leafDark} />
            {/* Arching feathered palm fronds */}
            <path d="M100 52 C74 28 46 34 30 56 C52 44 74 44 100 52 Z" fill={palette.leaf} />
            <path d="M100 52 C126 28 154 34 170 56 C148 44 126 44 100 52 Z" fill={palette.leaf} />
            <path d="M100 50 C80 18 54 14 38 28 C60 26 80 34 100 50 Z" fill={palette.leafDark} />
            <path d="M100 50 C120 18 146 14 162 28 C140 26 120 34 100 50 Z" fill={palette.leafDark} />
            <path d="M100 48 C96 22 100 12 100 10 C104 20 106 32 100 48 Z" fill={palette.leaf} />
            {/* Hanging bright Supari nut cluster */}
            <g>
              <line x1="100" y1="60" x2="112" y2="70" stroke="#7A5A3A" strokeWidth="2.5" />
              <circle cx="108" cy="70" r="5" fill={palette.accent} />
              <circle cx="116" cy="74" r="5.5" fill={palette.accent} />
              <circle cx="109" cy="79" r="5" fill="#E69A28" />
              <circle cx="117" cy="83" r="4.5" fill={palette.accent} />
            </g>
          </g>
        );
      case 'coconut':
        return (
          <g>
            {/* Gently curved ringed coconut trunk */}
            <path d="M96 134 C90 104 102 74 104 50" stroke="#8F6A4A" strokeWidth="14" fill="none" strokeLinecap="round" />
            {[64, 78, 92, 106, 120].map((y) => (
              <path key={y} d={`M${93 + (y < 90 ? 5 : 0)} ${y} Q100 ${y + 3} ${107 + (y < 90 ? 4 : -1)} ${y}`} stroke="#5D422A" strokeWidth="2.2" fill="none" />
            ))}
            {/* Sweeping coconut fronds */}
            <path d="M104 50 C70 24 40 36 22 68 C46 50 74 44 104 50 Z" fill={palette.leaf} />
            <path d="M104 50 C138 24 166 36 180 68 C158 50 132 44 104 50 Z" fill={palette.leaf} />
            <path d="M104 48 C82 14 52 10 34 26 C60 22 82 32 104 48 Z" fill={palette.leafDark} />
            <path d="M104 48 C126 14 156 10 172 26 C148 22 126 32 104 48 Z" fill={palette.leafDark} />
            {/* Cluster of plump coconuts */}
            <circle cx="95" cy="56" r="8" fill={palette.accent} />
            <circle cx="111" cy="56" r="8.5" fill={palette.accent} />
            <circle cx="103" cy="65" r="8" fill="#5A9A3E" />
            <circle cx="93" cy="54" r="2.2" fill="#FFF" opacity="0.28" />
            <circle cx="109" cy="54" r="2.2" fill="#FFF" opacity="0.28" />
          </g>
        );
      case 'mango':
        return (
          <g>
            {/* Sturdy mango trunk */}
            <path d="M96 134 L98 84 L104 84 L106 134 Z" fill="#6E4B32" />
            <path d="M99 96 L78 74" stroke="#6E4B32" strokeWidth="6" strokeLinecap="round" />
            <path d="M103 94 L124 72" stroke="#6E4B32" strokeWidth="6" strokeLinecap="round" />
            {/* Lush domed canopy */}
            <circle cx="72" cy="68" r="28" fill={palette.leafDark} />
            <circle cx="128" cy="68" r="28" fill={palette.leafDark} />
            <circle cx="100" cy="48" r="34" fill={palette.leaf} />
            <circle cx="84" cy="46" r="18" fill="#4BA356" opacity="0.55" />
            {/* Ripe golden-sunset mangoes */}
            {[[72, 74], [116, 60], [98, 72], [130, 76]].map(([mx, my], i) => (
              <g key={i} transform={`translate(${mx},${my}) rotate(${i % 2 === 0 ? -15 : 15})`}>
                <path d="M0 -8 C7 -7 9 3 4 9 C0 12 -6 10 -7 3 C-8 -3 -5 -8 0 -8 Z" fill={i % 2 === 0 ? '#FFB703' : '#FF7F50'} />
                <ellipse cx="-2" cy="-3" rx="2" ry="3.5" fill="#FFF" opacity="0.28" />
              </g>
            ))}
          </g>
        );
      case 'lemon':
      case 'guava':
        return (
          <g>
            <path d="M97 134 L99 88 L103 88 L105 134 Z" fill="#78563A" />
            <path d="M100 100 L76 80" stroke="#78563A" strokeWidth="5" strokeLinecap="round" />
            <path d="M102 98 L126 78" stroke="#78563A" strokeWidth="5" strokeLinecap="round" />
            <circle cx="72" cy="70" r="26" fill={palette.leafDark} />
            <circle cx="128" cy="68" r="25" fill={palette.leaf} />
            <circle cx="100" cy="50" r="31" fill={palette.leaf} />
            {[[74, 72], [122, 64], [98, 62], [112, 82], [86, 46]].map(([fx, fy], i) => (
              <g key={i}>
                <circle cx={fx} cy={fy} r={artKey === 'lemon' ? 7.5 : 8.5} fill={palette.accent} />
                <circle cx={fx - 2.2} cy={fy - 2.2} r="2.2" fill="#FFF" opacity="0.35" />
              </g>
            ))}
            {hasFlowers && (
              <g style={flowerStyle}>
                <circle cx="62" cy="50" r="5" fill="#FFFDF5" />
                <circle cx="62" cy="50" r="2" fill="#FFD166" />
                <circle cx="136" cy="52" r="5" fill="#FFFDF5" />
                <circle cx="136" cy="52" r="2" fill="#FFD166" />
              </g>
            )}
          </g>
        );
      default:
        // Lush broad-leaf tropical fallback for fiddle, calathea, rubber, zz, jade, bird_paradise, tulsi, rosemary, mint, alocasia
        return (
          <g>
            <path d="M100 132 L72 64" stroke={palette.leafDark} strokeWidth="4" strokeLinecap="round" />
            <path d="M100 132 L128 60" stroke={palette.leafDark} strokeWidth="4" strokeLinecap="round" />
            <path d="M100 132 L100 38" stroke={palette.leafDark} strokeWidth="4.5" strokeLinecap="round" />
            <ellipse cx="66" cy="70" rx="22" ry="34" fill={palette.leafDark} transform="rotate(-24 66 70)" />
            <ellipse cx="134" cy="66" rx="22" ry="34" fill={palette.leaf} transform="rotate(24 134 66)" />
            <ellipse cx="100" cy="48" rx="24" ry="38" fill={palette.leaf} />
            <path d="M100 18 V82" stroke={palette.accent} strokeWidth="2.5" opacity="0.65" />
            <path d="M62 46 L76 92" stroke={palette.accent} strokeWidth="2" opacity="0.45" />
            <path d="M138 44 L124 88" stroke={palette.accent} strokeWidth="2" opacity="0.45" />
            {hasFlowers && (
              <g style={flowerStyle}>
                <circle cx="100" cy="24" r="9" fill={palette.accent} />
                <circle cx="100" cy="24" r="4" fill="#FFD166" />
              </g>
            )}
          </g>
        );
    }
  };

  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <rect width="200" height="200" fill={bg} />
      {/* Sun / Moon disc */}
      <circle
        cx={isNight ? '156' : '44'}
        cy="38"
        r="24"
        fill={isNight ? '#C8B6FF' : palette.accent}
        opacity={isNight ? '0.18' : '0.28'}
      />
      {renderFoliage()}
      {renderPot(artKey === 'bonsai' ? 'shallow' : artKey === 'snake' || artKey === 'zz' ? 'tall' : artKey === 'echeveria' || artKey === 'jade' ? 'round' : 'classic')}
    </svg>
  );
};

interface PlantMediaProps {
  plant: Plant;
  isNight: boolean;
  preferPhoto?: boolean;
  className?: string;
}

export const PlantMedia: React.FC<PlantMediaProps> = ({
  plant,
  isNight,
  preferPhoto = true,
  className = 'w-full h-full object-cover',
}) => {
  const [imgError, setImgError] = useState(false);

  if (preferPhoto && plant.imageUrl && !imgError) {
    return (
      <div className="relative w-full h-full overflow-hidden" style={{ background: isNight ? plant.palette.bgDark : plant.palette.bg }}>
        <img
          src={plant.imageUrl}
          alt={`${plant.name} (${plant.scientificName}) live plant`}
          width={640}
          height={480}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${className} h-full w-full object-cover transition-transform duration-500 ${isNight ? 'brightness-85 saturate-90' : ''}`}
        />
        {isNight && plant.hasFlowers && (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A1913]/45 via-transparent to-[#2A1D45]/25" />
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      <BotanicalSvg
        artKey={plant.artKey}
        palette={plant.palette}
        isNight={isNight}
        hasFlowers={plant.hasFlowers}
        className="w-full h-full object-cover"
      />
      {imgError && (
        <div className="sr-only">
          <Leaf className="w-4 h-4" />
          {plant.name}
        </div>
      )}
    </div>
  );
};
