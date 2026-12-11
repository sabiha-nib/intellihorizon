import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { cspNonce } from "./lib/csp-nonce";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Every script the router renders carries this request's nonce (see the strict Report-Only CSP in security-headers).
    ssr: { nonce: cspNonce() },
  });

  return router;
};
