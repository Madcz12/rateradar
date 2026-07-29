# @rateradar/eslint-config

Shared ESLint 9 flat config for the RateRadar monorepo.

## Usage

In an app workspace (e.g. `apps/backend/eslint.config.mjs`):

```js
import rateradar from '@rateradar/eslint-config';

export default [
  ...rateradar,
  {
    // app-specific overrides here
  },
];
```

> The export is an array (flat config). Always **spread** it (`...rateradar`)
> instead of wrapping it in a second array, so app overrides merge correctly.