'use client';
import { createContext, useContext } from 'react';

export interface Me {
  user_id: string; phone: string | null; email?: string | null; display_name: string | null;
  tenant_id: string; tenant_name: string | null; tenant_status: string | null;
  role: string; permissions: string[];
  /** Sector packs the company turned on (delivery, freight, coldchain, staffing, concrete, internal, distribution). */
  packs?: string[];
  scope: { legal_entity_ids: string[]; branch_ids: string[] };
  legal_entities: { id: string; name: string; country: string; currency: string; timezone: string }[];
  mfa_enabled?: boolean;
  /** An administrator chose the current password: only the account screen works until it is replaced. */
  must_change_password?: boolean;
  /** The company's plan and subscription dates (batch 12). */
  subscription?: { plan_code: string | null; plan_name: string | null; trial_ends_at: string | null; current_period_end: string | null; grace_ends_at: string | null } | null;
  /** A platform administrator: sees the platform owner's panel. */
  platform_admin?: boolean;
}
export const MeContext = createContext<Me | null>(null);
export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMe outside the app shell');
  return me;
}
export function hasPack(me: Me, pack: string) {
  return !me.packs || pack.split('|').some((p) => me.packs!.includes(p));
}
export function can(me: Me, perm: string) {
  return me.permissions.includes('*') || me.permissions.includes(perm);
}
