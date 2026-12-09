import { flatRecommended } from "@firebase/eslint-plugin-security-rules";

export default [
  {
    ignores: [
      "dist/**",
      "node_modules/**",
      "stitch_refonte_baroque_moderne_minimaliste/**",
      "public/**",
      "server.js",
      "src/**"
    ]
  },
  flatRecommended
];
