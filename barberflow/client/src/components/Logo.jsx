export default function Logo({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#171a1f" stroke="#343a44" />
      <path d="M9 6h4l10 20h-4z" fill="#d4a24c" />
      <path d="M19 6h4L13 26H9z" fill="#edeef0" />
    </svg>
  );
}
