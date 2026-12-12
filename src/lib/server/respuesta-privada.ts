import "server-only";
import { manejarError } from "@/lib/errors";

// datos de una sola empresa: ni el navegador ni un proxy deben guardarlos
export const ENCABEZADOS_PRIVADOS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
} as const;

function conEncabezadosPrivados(response: Response) {
  for (const [k, v] of Object.entries(ENCABEZADOS_PRIVADOS)) response.headers.set(k, v);
  return response;
}

export function conRespuestaPrivada<A extends unknown[]>(handler: (req: Request, ...args: A) => Promise<Response>) {
  return async (req: Request, ...args: A): Promise<Response> => {
    try {
      return conEncabezadosPrivados(await handler(req, ...args));
    } catch (error) {
      return conEncabezadosPrivados(manejarError(error));
    }
  };
}
