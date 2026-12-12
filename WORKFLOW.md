# Pulse — fix workflow

Har phase ke baad `npx tsc --noEmit`. Sab phases ke baad `npm run build` + smoke test.

## Phase 1 — Settings — DONE
- [x] Account form JSON bhejta hai (pehle FormData bhejta tha, save fail hota tha)
- [x] `/api/users/me` PUT: fullName, bio, website, phone, gender, photo (photo 400px tak resize)
- [x] Settings tabs me Billing / Help / About hataye (unka content nahi tha)
- [x] Security tab se fake 2FA, data download, delete account, sessions hataye
- [x] Unused `/api/settings/security` route delete

## Phase 2 — Toote links / routes — DONE
- [x] `GET /api/posts/[postId]` + `/posts/[postId]` page
- [x] `GET /api/reels/[reelId]` + `/reels/[reelId]` page
- [x] Explore grid se `/posts/[id]` aur `/reels/[id]` ab kaam karte hain
- [x] SuggestedUsers ke dead footer links hataye
- [x] Explore ke fake People / Tags / Places → asli suggested users + hashtags
- [x] Places tab hataya (uska data nahi tha)

## Phase 3 — Profile aur privacy — DONE
- [x] Profile tabs: Reels aur Saved asli data se
- [x] Tagged tab hataya (feature nahi hai)
- [x] Private account: posts/reels sirf followers ko, lock message
- [x] Explore me private accounts ke posts hide

## Phase 4 — Notifications — DONE
- [x] Post like par notification (khud ko nahi)
- [x] Post comment par notification
- [x] Reel comment par notification
- [x] Dead Accept/Decline buttons hataye

## Phase 5 — UI / fonts / nav — DONE
- [x] Inter font apply (body ka Arial override hataya)
- [x] Broken dark mode media query hataya (ab hamesha light theme)
- [x] Mobile bottom nav me Messages
- [x] Signup success message signin page par
- [x] Profile page aur explore page par skeleton loading

## Phase 6 — Post card — DONE
- [x] Comments list dikhti hai (fetch + post)
- [x] Save state server se (feed + detail API)
- [x] Share button (Web Share / link copy)
- [x] Multi-image arrows
- [x] Dead ellipsis menu hataya

## Phase 7 — Reels — DONE
- [x] Tap = pause, sirf kinare par next/prev (pehle poora video covered tha)
- [x] Reels comments asli (GET/POST API + UI)
- [x] Like count live update
- [x] Dead Follow button hataya (profile se follow hota hai)

## Phase 8 — Chat — DONE
- [x] Image attach (resize + socket)
- [x] Unread badge chat kholne par clear
- [x] Online/offline dot realtime
- [x] Conversation preview: Photo / Voice note

## Phase 9 — Final check — DONE
- [x] `npx tsc --noEmit` = 0
- [x] `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` = 0
- [x] `npm run build` = exit 0
- [x] Dev server smoke: signin/signup/reels/profile 200, API bina login 401

## Baaki (agla kaam)
- [ ] Settings ke privacy/notification toggles save hote hain, par behaviour change nahi karte
- [ ] Follow requests / private account approval (abhi private account par koi bhi follow kar sakta hai)
- [ ] Group chat UI (backend support hai)
- [ ] TURN server (strict NAT par call fail)
- [ ] Media base64 ki jagah cloud storage (Mongo 16 MB limit)
- [ ] Infinite scroll, followers/following list, block/report, forgot password
