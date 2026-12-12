import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals"),
  {
    rules: {
      // Media is stored as data URLs, so next/image is not used yet.
      "@next/next/no-img-element": "off",
      // Deliberate `as any` for the MongoDB update typings.
      "@typescript-eslint/no-explicit-any": "off",
    },
  },
];

export default eslintConfig;
