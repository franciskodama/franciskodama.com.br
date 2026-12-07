import React from 'react';

export function CanadaFlag({ className = 'w-full h-full' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 7200 4800"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Canadian Flag"
    >

      <g>
        {/* Left red stripe */}
        <rect x="0" y="0" width="1800" height="4800" fill="#d52b1e" />

        {/* Center white stripe */}
        <rect x="1800" y="0" width="3600" height="4800" fill="#ffffff" />

        {/* Right red stripe */}
        <rect x="5400" y="0" width="1800" height="4800" fill="#d52b1e" />

        {/* Official Canadian Maple Leaf, scaled to the 3:2 card (keeps the 1:2:1 pales) */}
        <g transform="translate(3600 2400) scale(0.75) translate(-4800 -2400)">
          <path
            fill="#d52b1e"
            d="m4890 4430-45-863a95 95 0 0 1 111-98l859 151-116-320a65 65 0 0 1 20-73l941-762-212-99a65 65 0 0 1-34-79l186-572-542 115a65 65 0 0 1-73-38l-105-247-423 454a65 65 0 0 1-111-57l204-1052-327 189a65 65 0 0 1-91-27l-332-652-332 652a65 65 0 0 1-91 27l-327-189 204 1052a65 65 0 0 1-111 57l-423-454-105 247a65 65 0 0 1-73 38l-542-115 186 572a65 65 0 0 1-34 79l-212 99 941 762a65 65 0 0 1 20 73l-116 320 859-151a95 95 0 0 1 111 98l-45 863z"
          />
        </g>
      </g>
    </svg>
  );
}
