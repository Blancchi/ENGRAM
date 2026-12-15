// Lets Node run the app's TypeScript API files directly: resolves './settings' to './settings.ts'.
// Needs Node 22.18+ (built-in type stripping). No extra packages.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const fromApp = context.parentURL?.includes('/src/services/api/');
    return nextResolve(fromApp && /^\.\/\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context);
  },
});
