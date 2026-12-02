import { headers } from 'next/headers';
import type { RouteKey, RouteResponse } from '@/contract';
import { callApi, type CallInput } from './api';

/** The input may be left out when the route needs neither params, body nor file. */
type ServerArgs<K extends RouteKey> = object extends CallInput<K> ? [input?: CallInput<K>] : [input: CallInput<K>];

/**
 * `callApi` for server components: forwards the incoming request's cookies, so the API sees the
 * visitor's session. Reads request headers, so under Cache Components it must run inside a <Suspense> boundary.
 */
export async function serverApi<K extends RouteKey>(key: K, ...args: ServerArgs<K>): Promise<RouteResponse<K>> {
  const cookie = (await headers()).get('cookie') ?? '';
  const call = callApi as (key: K, input: unknown, options: { cookie: string }) => Promise<RouteResponse<K>>;
  return call(key, args[0], { cookie });
}
