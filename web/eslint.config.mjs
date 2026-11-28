import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  ...coreWebVitals,
  ...typescript,
  { ignores: ["out/**", ".next/**", "next-env.d.ts", "node_modules/**"] },
];

export default config;
