import { DiscordSDK } from '@discord/embedded-app-sdk';

export interface DiscordProfile {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
  discriminator?: string;
}

export interface DiscordAuthResult {
  isDiscord: boolean;
  channelId: string;
  guildId: string | null;
  user: DiscordProfile | null;
  scopes: string[];
}

export let discordSdk: DiscordSDK | null = null;
export let isDiscord = false;
export let channelId = 'lobby';

let cachedAuthPromise: Promise<DiscordAuthResult> | null = null;

export const inDiscordFrame = (() => {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    params.has('frame_id') ||
    params.has('instance_id') ||
    params.has('discord_frame') ||
    /\.discordsays\.com$/i.test(window.location.hostname)
  );
})();

export function getDiscordAvatarUrl(user: DiscordProfile): string {
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=64`;
  }
  if (user.discriminator && user.discriminator !== '0') {
    const idx = Number(user.discriminator) % 5;
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  }
  try {
    const idx = Number((BigInt(user.id) >> 22n) % 6n);
    return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
  } catch {
    return 'https://cdn.discordapp.com/embed/avatars/0.png';
  }
}

export function getDiscordDisplayName(user: DiscordProfile): string {
  const globalName = user.global_name?.trim();
  if (globalName) return globalName;
  if (user.username?.trim()) return user.username.trim();
  return `DiscordUser-${user.id.slice(-4)}`;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`[discord] ${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function isUserCancelledError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  return (
    msg.includes('access_denied') ||
    msg.includes('user denied') ||
    msg.includes('user rejected') ||
    msg.includes('cancelled by user') ||
    msg.includes('canceled by user')
  );
}

async function resolveDiscordClientId(): Promise<string> {
  if (typeof window === 'undefined') return '';
  const params = new URLSearchParams(window.location.search);
  const paramId = params.get('client_id') || params.get('application_id');
  if (paramId && paramId.trim()) return paramId.trim();

  // Discord Activity iframe runs on https://<APPLICATION_ID>.discordsays.com/
  const hostMatch = window.location.hostname.match(/^(\d{17,20})\.discordsays\.com$/i);
  if (hostMatch?.[1]) return hostMatch[1];

  const envId = (import.meta as any).env?.VITE_DISCORD_CLIENT_ID;
  if (envId && String(envId).trim()) return String(envId).trim();

  // Fallback to runtime server/worker config if DISCORD_CLIENT_ID binding is set
  try {
    const resp = await fetch('/api/discord-config', { cache: 'no-store' });
    if (resp.ok) {
      const data = await resp.json();
      if (data?.clientId && String(data.clientId).trim()) {
        return String(data.clientId).trim();
      }
    }
  } catch {
    // Ignore
  }

  return '';
}

async function exchangeAndAuthenticate(
  sdk: DiscordSDK,
  clientId: string,
  authData: { code?: string; access_token?: string }
): Promise<{ user: DiscordProfile | null; scopes: string[] }> {
  // Public client (PKCE): access_token returned directly
  if (authData.access_token) {
    const auth = await withTimeout(
      sdk.commands.authenticate({ access_token: String(authData.access_token) }),
      10000,
      'authenticate'
    );
    return {
      user: (auth?.user as DiscordProfile) ?? null,
      scopes: Array.isArray(auth?.scopes) ? auth.scopes.map(String) : [],
    };
  }

  // Confidential client: exchange authorization code on our backend
  if (authData.code) {
    const tokenResp = await fetch('/api/exchange', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: String(authData.code),
        client_id: clientId,
      }),
    });

    if (!tokenResp.ok) {
      const errBody = await tokenResp.text().catch(() => '');
      throw new Error(`[discord] /api/exchange failed (${tokenResp.status}): ${errBody}`);
    }

    const tokenJson = await tokenResp.json();
    if (!tokenJson?.access_token) {
      throw new Error('[discord] /api/exchange returned no access_token');
    }

    const auth = await withTimeout(
      sdk.commands.authenticate({ access_token: String(tokenJson.access_token) }),
      10000,
      'authenticate'
    );
    return {
      user: (auth?.user as DiscordProfile) ?? null,
      scopes: Array.isArray(auth?.scopes) ? auth.scopes.map(String) : [],
    };
  }

  return { user: null, scopes: [] };
}

async function runAuthorize(
  sdk: DiscordSDK,
  clientId: string
): Promise<{ user: DiscordProfile | null; scopes: string[] }> {
  // 1. Silent check first (`prompt: 'none'`) so returning users who already
  //    authorized Bible Songs sign in silently without seeing the OAuth modal again.
  //    Note: checking `['identify']` with `prompt: 'none'` avoids Discord forcing a
  //    re-prompt for `guilds.join` on every subsequent launch.
  try {
    const silentResult = await withTimeout(
      sdk.commands.authorize({
        client_id: clientId,
        response_type: 'code',
        state: '',
        prompt: 'none',
        scope: ['identify'],
      }),
      8000,
      'authorize(silent)'
    );

    if (silentResult) {
      const authenticated = await exchangeAndAuthenticate(
        sdk,
        clientId,
        silentResult as { code?: string; access_token?: string }
      );
      if (authenticated.user) {
        return authenticated;
      }
    }
  } catch {
    // Expected for first-time users who have not authorized the app yet.
  }

  // 2. First-time (or revoked) user: open interactive Discord OAuth popup once.
  //    Request identify + guilds.join first; if guilds.join is rejected by
  //    Discord (e.g. invalid scope / missing bot config), fall back to ['identify'].
  const scopeAttempts: Array<Array<'identify' | 'guilds.join'>> = [
    ['identify', 'guilds.join'],
    ['identify'],
  ];

  for (let i = 0; i < scopeAttempts.length; i++) {
    const scopes = scopeAttempts[i];
    try {
      const result = await withTimeout(
        sdk.commands.authorize({
          client_id: clientId,
          response_type: 'code',
          state: '',
          scope: scopes,
        }),
        180000,
        `authorize(${scopes.join(',')})`
      );

      if (!result) continue;
      const authData = result as { code?: string; access_token?: string };
      const authenticated = await exchangeAndAuthenticate(sdk, clientId, authData);
      if (authenticated.user) {
        return authenticated;
      }
    } catch (err) {
      console.warn(`[Discord] authorize/exchange failed for [${scopes.join(', ')}]:`, err);
      if (isUserCancelledError(err)) {
        break;
      }
    }
  }

  return { user: null, scopes: [] };
}

export async function initDiscord(): Promise<DiscordAuthResult> {
  if (cachedAuthPromise) {
    return cachedAuthPromise;
  }

  cachedAuthPromise = (async (): Promise<DiscordAuthResult> => {
    if (!inDiscordFrame) {
      isDiscord = false;
      if (typeof window !== 'undefined') {
        channelId = new URLSearchParams(window.location.search).get('channel_id') || 'lobby';
      }
      return { isDiscord: false, channelId, guildId: null, user: null, scopes: [] };
    }

    const params = new URLSearchParams(window.location.search);
    const resolvedChannel = params.get('channel_id') || 'lobby';
    const resolvedGuild = params.get('guild_id') || null;

    try {
      const clientId = await resolveDiscordClientId();
      if (!clientId) {
        console.warn('[Discord] Could not resolve Discord client_id');
        return {
          isDiscord: true,
          channelId: resolvedChannel,
          guildId: resolvedGuild,
          user: null,
          scopes: [],
        };
      }

      discordSdk = new DiscordSDK(clientId);
      await withTimeout(discordSdk.ready(), 8000, 'sdk.ready');
      isDiscord = true;
      channelId = discordSdk.channelId || resolvedChannel;

      const { user, scopes } = await runAuthorize(discordSdk, clientId);
      return {
        isDiscord: true,
        channelId,
        guildId: discordSdk.guildId || resolvedGuild,
        user,
        scopes,
      };
    } catch (err) {
      console.warn('[Discord] init failed:', err);
      isDiscord = false;
      return {
        isDiscord: false,
        channelId: resolvedChannel,
        guildId: resolvedGuild,
        user: null,
        scopes: [],
      };
    }
  })();

  return cachedAuthPromise;
}

export function openExternalUrl(url: string) {
  if (inDiscordFrame && discordSdk && typeof discordSdk.commands?.openExternalLink === 'function') {
    discordSdk.commands.openExternalLink({ url }).catch((err) => {
      console.warn('[discord] openExternalLink failed, falling back to window.open', err);
      window.open(url, '_blank', 'noopener,noreferrer');
    });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
