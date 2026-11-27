import { api } from './api';
import type { Detected } from './types';

/**
 * Названия купленных, но не установленных Steam-игр. Сканер находит их appid
 * в локальном кэше клиента Steam без ключа API, а названия и тип (игра / DLC / программа)
 * берутся из открытого Steam Store API. Результат кэшируется: '' — «не игра / нет в магазине».
 */
const KV = 'steamStoreNames';
const BATCH = 100;

interface StoreItem {
  appid?: number;
  id?: number;
  success?: number;
  name?: string;
  type?: number;
}

async function fetchBatch(ids: number[]): Promise<Record<string, string>> {
  const input = {
    ids: ids.map((appid) => ({ appid })),
    context: { language: 'english', country_code: 'US' },
    data_request: {},
  };
  const url = `https://api.steampowered.com/IStoreBrowseService/GetItems/v1/?input_json=${encodeURIComponent(JSON.stringify(input))}`;
  const res = await api.httpJson<{ response?: { store_items?: StoreItem[] } }>(url);
  const out: Record<string, string> = {};
  for (const id of ids) out[id] = '';
  for (const it of res.response?.store_items ?? []) {
    const id = it.appid ?? it.id;
    if (!id) continue;
    // type: 0 — игра; DLC, демо, программы, саундтреки и т. п. пропускаем
    const isGame = it.success === 1 && (it.type === undefined || it.type === 0);
    out[id] = isGame && it.name ? it.name.trim() : '';
  }
  return out;
}

/** Подставляет названия в найденные без имени Steam-игры и убирает то, что не является игрой. */
export async function resolveOwnedNames(games: Detected[]): Promise<Detected[]> {
  const unnamed = games.filter((g) => g.platform === 'steam' && g.ownedOnly && !g.name.trim());
  if (!unnamed.length) return games;
  const cache = await api.kvGet<Record<string, string>>(KV, {});
  const missing = unnamed.map((g) => g.sourceId).filter((id) => !(id in cache) && /^\d+$/.test(id));
  let changed = false;
  for (let i = 0; i < missing.length; i += BATCH) {
    try {
      Object.assign(cache, await fetchBatch(missing.slice(i, i + BATCH).map(Number)));
      changed = true;
    } catch {
      break; // нет сети — попробуем при следующем сканировании
    }
  }
  if (changed) await api.kvSet(KV, cache);
  return games.flatMap((g) => {
    if (!(g.platform === 'steam' && g.ownedOnly && !g.name.trim())) return [g];
    const name = cache[g.sourceId];
    return name ? [{ ...g, name }] : [];
  });
}
