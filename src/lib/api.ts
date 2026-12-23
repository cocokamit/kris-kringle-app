import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && key)

let client: SupabaseClient | null = null
function db(): SupabaseClient {
  if (!client) {
    if (!url || !key) throw new Error('This site is not connected to its database yet.')
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
  }
  return client
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args)
  if (error) {
    // Messages raised by our own functions are written for people; anything else is not.
    const friendly = error.code === 'P0001' ? error.message
      // The site was updated before the matching database step was installed.
      : error.code === 'PGRST202' ? 'This part isn’t switched on yet. Ask the organizer for help.'
      : null
    throw new Error(friendly ?? 'Something went wrong talking to the server. Check your connection and try again.')
  }
  return data as T
}

export type WishItem = { text: string; link: string }
export type Wishlist = { items: WishItem[]; notes: string }

export type EventInfo = {
  id: string
  name: string
  budget: string
  message: string
  party_at: string
  status: 'open' | 'drawn'
  revealed: boolean
  now: string
  participant_count: number
}

export type Message = { mine: boolean; body: string; at: string }

export type MeData = {
  event: EventInfo
  me: { name: string; wishlist: Wishlist }
  match: null | {
    my_codename: string
    recipient_codename: string
    recipient_wishlist: Wishlist
    recipient_name: string | null
    santa_name: string | null
    to_recipient: Message[]
    from_santa: Message[]
  }
}

export type AdminPerson = {
  id: string; name: string; has_wishlist: boolean; viewed: boolean; joined_at: string
  links_replaced?: number
}
export type LinkRequest = { id: string; typed_name: string; code: string; participant_id: string | null; created_at: string }
export type AdminData = EventInfo & { people: AdminPerson[]; can_undo_draw: boolean; link_requests?: LinkRequest[] }

export type RevealData = EventInfo & {
  locked: boolean
  chain?: { name: string; codename: string; santa: string }[]
}

export const api = {
  createEvent: (a: { name: string; partyAt: string; budget: string; message: string }) =>
    rpc<{ event_id: string; admin_token: string }>('kk_create_event', {
      p_name: a.name, p_party_at: a.partyAt, p_budget: a.budget, p_message: a.message,
    }),
  event: (eventId: string) => rpc<EventInfo>('kk_event', { p_event_id: eventId }),
  join: (eventId: string, name: string, w: Wishlist) =>
    rpc<{ token: string }>('kk_join', { p_event_id: eventId, p_name: name, p_items: w.items, p_notes: w.notes }),
  me: (token: string) => rpc<MeData>('kk_me', { p_token: token }),
  updateName: (token: string, name: string) =>
    rpc<{ ok: true; name: string }>('kk_update_name', { p_token: token, p_name: name }),
  updateWishlist: (token: string, w: Wishlist) =>
    rpc<{ ok: true }>('kk_update_wishlist', { p_token: token, p_items: w.items, p_notes: w.notes }),
  sendMessage: (token: string, to: 'recipient' | 'santa', body: string) =>
    rpc<{ ok: true }>('kk_send_message', { p_token: token, p_to: to, p_body: body }),
  admin: (token: string) => rpc<AdminData>('kk_admin', { p_admin_token: token }),
  updateEvent: (token: string, a: { name: string; partyAt: string; budget: string; message: string }) =>
    rpc<{ ok: true }>('kk_admin_update_event', {
      p_admin_token: token, p_name: a.name, p_party_at: a.partyAt, p_budget: a.budget, p_message: a.message,
    }),
  remove: (token: string, participantId: string) =>
    rpc<{ ok: true }>('kk_admin_remove', { p_admin_token: token, p_participant_id: participantId }),
  draw: (token: string) => rpc<{ ok: true; count: number }>('kk_admin_draw', { p_admin_token: token }),
  undoDraw: (token: string) => rpc<{ ok: true }>('kk_admin_undo_draw', { p_admin_token: token }),
  requestLink: (eventId: string, name: string) =>
    rpc<{ request_token: string; code: string }>('kk_request_link', { p_event_id: eventId, p_name: name }),
  linkRequestStatus: (requestToken: string) =>
    rpc<{ status: 'pending' | 'approved' | 'closed'; code?: string }>('kk_link_request_status', { p_request_token: requestToken }),
  approveLink: (token: string, requestId: string, participantId: string) =>
    rpc<{ ok: true }>('kk_admin_approve_link', { p_admin_token: token, p_request_id: requestId, p_participant_id: participantId }),
  rejectLink: (token: string, requestId: string) =>
    rpc<{ ok: true }>('kk_admin_reject_link', { p_admin_token: token, p_request_id: requestId }),
  reveal: (eventId: string) => rpc<RevealData>('kk_reveal', { p_event_id: eventId }),
}
