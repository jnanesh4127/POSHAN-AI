export function PoshanLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="POSHAN AI Logo"
    >
      <rect width="48" height="48" rx="12" fill="#176B45" />
      {/* Green leaf arc */}
      <path
        d="M36 12C27.5 12 21.5 17 20 25.5C27.5 25 34.5 20.5 36 12Z"
        fill="#DDF5E7"
      />
      {/* Child silhouette head and raised arms */}
      <circle cx="19" cy="18" r="4" fill="#FFFFFF" />
      <path
        d="M12.5 25.5C14.5 23.5 16.8 23 19 23C21.5 23 23.8 24 25.5 26"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      {/* Nutrition bowl symbol */}
      <path
        d="M12 29.5H36C35 35.5 30 39 24 39C18 39 13 35.5 12 29.5Z"
        fill="#DDF5E7"
      />
      <path d="M18 29.5V33" stroke="#176B45" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M24 29.5V34" stroke="#176B45" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M30 29.5V33" stroke="#176B45" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
