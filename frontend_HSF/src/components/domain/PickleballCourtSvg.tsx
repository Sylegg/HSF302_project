import React, { useState } from 'react';

export type CourtZoneKey = 'kitchen' | 'service_even' | 'service_odd' | 'baseline' | null;

const ZONE_INFO: Record<Exclude<CourtZoneKey, null>, { title: string; detail: string }> = {
  kitchen: {
    title: 'Vùng Non-Volley (Kitchen — rộng 2,13m mỗi bên lưới)',
    detail: 'Tuyệt đối không được đập bóng trên không (volley) khi chân đang chạm vùng này hoặc vạch Kitchen, kể cả khi đà quán tính kéo người bước vào sau cú đánh.',
  },
  service_even: {
    title: 'Ô giao bóng Bên Phải (Ô Chẵn — Even Court)',
    detail: 'Vị trí đứng giao bóng đầu tiên khi điểm số của đội giao bóng là số chẵn (0, 2, 4, 6, 8, 10). Giao bóng chéo sân qua khỏi vạch Kitchen đối diện.',
  },
  service_odd: {
    title: 'Ô giao bóng Bên Trái (Ô Lẻ — Odd Court)',
    detail: 'Vị trí giao bóng khi điểm số của đội đang giao là số lẻ (1, 3, 5, 7, 9). Giao bóng thấp tay dưới thắt lưng, mặt vợt thấp hơn cổ tay.',
  },
  baseline: {
    title: 'Đường cuối sân (Baseline — rộng 6,10m)',
    detail: 'Khi giao bóng, cả hai bàn chân phải ở phía sau vạch Baseline, không dẫm lên vạch hoặc bước vào trong sân trước khi vợt chạm bóng.',
  },
};

export const PickleballCourtSvg: React.FC<{ interactive?: boolean }> = ({ interactive = true }) => {
  const [activeZone, setActiveZone] = useState<CourtZoneKey>('kitchen');

  return (
    <div className="space-y-3">
      <div className="rounded-card bg-[#073B2A] p-4 sm:p-6 border border-[#125841] text-white overflow-hidden">
        <div className="flex items-center justify-between text-xs text-white/80 mb-3 num-tabular">
          <span className="font-medium">Sơ đồ sân Pickleball tiêu chuẩn quốc tế</span>
          <span>13,41m × 6,10m (44ft × 20ft)</span>
        </div>

        <svg
          viewBox="0 0 680 340"
          role="img"
          aria-label="Sơ đồ kích thước sân Pickleball tiêu chuẩn với vùng Kitchen 2,13m và các ô giao bóng"
          className="w-full h-auto select-none"
        >
          {/* Outer surround */}
          <rect x="10" y="10" width="660" height="320" rx="10" fill="#094A35" />

          {/* Court Surface */}
          <rect x="44" y="32" width="592" height="276" fill="#0B6E4F" stroke="#FFFFFF" strokeWidth="3" />

          {/* Left Odd / Even Service Courts */}
          <rect
            x="45.5"
            y="33.5"
            width="198"
            height="136.5"
            fill={activeZone === 'service_odd' ? 'rgba(198,244,50,0.20)' : 'transparent'}
            className={interactive ? 'cursor-pointer transition-colors duration-150' : ''}
            onClick={() => interactive && setActiveZone('service_odd')}
          />
          <rect
            x="45.5"
            y="170"
            width="198"
            height="136.5"
            fill={activeZone === 'service_even' ? 'rgba(198,244,50,0.20)' : 'transparent'}
            className={interactive ? 'cursor-pointer transition-colors duration-150' : ''}
            onClick={() => interactive && setActiveZone('service_even')}
          />

          {/* Right Even / Odd Service Courts */}
          <rect
            x="436.5"
            y="33.5"
            width="198"
            height="136.5"
            fill={activeZone === 'service_even' ? 'rgba(198,244,50,0.20)' : 'transparent'}
            className={interactive ? 'cursor-pointer transition-colors duration-150' : ''}
            onClick={() => interactive && setActiveZone('service_even')}
          />
          <rect
            x="436.5"
            y="170"
            width="198"
            height="136.5"
            fill={activeZone === 'service_odd' ? 'rgba(198,244,50,0.20)' : 'transparent'}
            className={interactive ? 'cursor-pointer transition-colors duration-150' : ''}
            onClick={() => interactive && setActiveZone('service_odd')}
          />

          {/* Non-Volley Zone (Kitchen) — both sides of net */}
          <rect
            x="244"
            y="33.5"
            width="192"
            height="273"
            fill={activeZone === 'kitchen' ? 'rgba(198,244,50,0.26)' : 'rgba(7,59,42,0.55)'}
            className={interactive ? 'cursor-pointer transition-colors duration-150' : ''}
            onClick={() => interactive && setActiveZone('kitchen')}
          />

          {/* Centerlines */}
          <line x1="44" y1="170" x2="244" y2="170" stroke="#FFFFFF" strokeWidth="2.5" />
          <line x1="436" y1="170" x2="636" y2="170" stroke="#FFFFFF" strokeWidth="2.5" />

          {/* Kitchen Lines */}
          <line x1="244" y1="32" x2="244" y2="308" stroke="#FFFFFF" strokeWidth="2.5" />
          <line x1="436" y1="32" x2="436" y2="308" stroke="#FFFFFF" strokeWidth="2.5" />

          {/* Baseline interactive hit zones */}
          <line
            x1="44"
            y1="32"
            x2="44"
            y2="308"
            stroke={activeZone === 'baseline' ? '#C6F432' : '#FFFFFF'}
            strokeWidth={activeZone === 'baseline' ? '6' : '3'}
            className={interactive ? 'cursor-pointer' : ''}
            onClick={() => interactive && setActiveZone('baseline')}
          />
          <line
            x1="636"
            y1="32"
            x2="636"
            y2="308"
            stroke={activeZone === 'baseline' ? '#C6F432' : '#FFFFFF'}
            strokeWidth={activeZone === 'baseline' ? '6' : '3'}
            className={interactive ? 'cursor-pointer' : ''}
            onClick={() => interactive && setActiveZone('baseline')}
          />

          {/* Net line */}
          <line x1="340" y1="20" x2="340" y2="320" stroke="#C6F432" strokeWidth="3.5" strokeDasharray="6 4" />
          <circle cx="340" cy="20" r="4.5" fill="#C6F432" />
          <circle cx="340" cy="320" r="4.5" fill="#C6F432" />

          {/* Court Labels */}
          <text x="144" y="105" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="600" opacity="0.9">
            Ô LẺ (TRÁI)
          </text>
          <text x="144" y="242" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="600" opacity="0.9">
            Ô CHẴN (PHẢI)
          </text>
          <text x="536" y="105" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="600" opacity="0.9">
            Ô CHẴN (PHẢI)
          </text>
          <text x="536" y="242" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="600" opacity="0.9">
            Ô LẺ (TRÁI)
          </text>

          <text x="292" y="166" textAnchor="middle" fill="#C6F432" fontSize="11" fontWeight="700">
            KITCHEN
          </text>
          <text x="292" y="183" textAnchor="middle" fill="#FFFFFF" fontSize="10" opacity="0.85">
            2,13 m
          </text>

          <text x="388" y="166" textAnchor="middle" fill="#C6F432" fontSize="11" fontWeight="700">
            KITCHEN
          </text>
          <text x="388" y="183" textAnchor="middle" fill="#FFFFFF" fontSize="10" opacity="0.85">
            2,13 m
          </text>

          {/* Pickleball trajectory accent */}
          <path
            d="M 110 262 Q 285 160 590 70"
            fill="none"
            stroke="#C6F432"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            opacity="0.85"
          />
          <circle cx="590" cy="70" r="7" fill="#C6F432" />
        </svg>

        {interactive && (
          <div className="flex flex-wrap gap-2 mt-4">
            {(
              [
                ['kitchen', 'Vùng Kitchen (2,13m)'],
                ['service_even', 'Ô giao bóng Chẵn'],
                ['service_odd', 'Ô giao bóng Lẻ'],
                ['baseline', 'Vạch cuối sân (Baseline)'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveZone(key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors duration-150 cursor-pointer ${
                  activeZone === key
                    ? 'bg-lime-ball text-ink font-semibold'
                    : 'bg-white/10 text-white hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {interactive && activeZone && (
        <div className="p-4 rounded-control bg-brand-soft border border-[#B8DFCE] text-sm">
          <p className="font-semibold text-brand">{ZONE_INFO[activeZone].title}</p>
          <p className="text-xs text-ink-secondary mt-1 leading-relaxed">{ZONE_INFO[activeZone].detail}</p>
        </div>
      )}
    </div>
  );
};
