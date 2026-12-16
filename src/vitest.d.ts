// Registers the @testing-library/jest-dom matchers (toBeInTheDocument, etc.)
// with Vitest's `expect` so `tsc --noEmit` recognises them in *.test.tsx files.
import '@testing-library/jest-dom/vitest';
