import React from 'react';

interface RoshniLogoProps {
  size?: number;
  className?: string;
}

/**
 * Pixel-faithful vector mark of the Roshni brand logo:
 * Indigo bill receipt with zigzag bottom, mini meter dial, amber Evidence line,
 * and magnifying glass with warm amber checkmark. Adapts cleanly to light & dark themes.
 */
export const RoshniLogo: React.FC<RoshniLogoProps> = ({ size = 34, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      {/* Receipt body */}
      <path
        d="M11 11C11 7.68629 13.6863 5 17 5H39C42.3137 5 45 7.68629 45 11V56.5L40.2 52.2L35.4 56.5L30.6 52.2L25.8 56.5L21 52.2L16.2 56.5L11 52.2V11Z"
        className="fill-[#292363] dark:fill-[#49468E]"
      />

      {/* Tiny meter dial ticks & needle */}
      <path
        d="M18.5 17.5C18.5 14 21.5 11.4 25 11.4C28.5 11.4 31.5 14 31.5 17.5"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeDasharray="1.8 2.6"
      />
      <path
        d="M25 17.5L28.2 14.1"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="25" cy="17.5" r="1.4" fill="#F5B02E" />

      {/* Three horizontal bill lines (middle line = Evidence amber) */}
      <rect x="17" y="24.5" width="12" height="3" rx="1.5" fill="#FFFFFF" />
      <rect x="17" y="31.5" width="13.5" height="3" rx="1.5" fill="#F5B02E" />
      <rect x="17" y="38.5" width="12" height="3" rx="1.5" fill="#FFFFFF" />

      {/* Magnifying glass outer cutout ring (matches page surface) */}
      <circle cx="42" cy="35" r="14.5" className="fill-bg" />

      {/* Magnifying glass rim & handle */}
      <circle
        cx="42"
        cy="35"
        r="11.2"
        className="fill-surface stroke-[#292363] dark:stroke-[#9FA5FF]"
        strokeWidth="3.6"
      />
      <path
        d="M50.5 43.5L58.5 51.5"
        className="stroke-[#292363] dark:stroke-[#9FA5FF]"
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* Warm amber checkmark inside lens */}
      <path
        d="M37.4 35.3L40.6 38.5L46.9 31.9"
        stroke="#F5B02E"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};
