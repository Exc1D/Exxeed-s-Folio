# Folio Security Specification

## 1. Data Invariants

1. **Draft Privacy**: Any document in `/posts/{postId}` with `status == 'draft'` MUST only be readable (`get` and `list`) by a verified admin (`isAdmin()`). Public visitors and unverified users may only read documents where `status == 'published'`.
2. **Owner-Only Mutations**: Only a verified admin (`isAdmin()`) with `email_verified == true` (either bootstrapped owner email `davidaviado.dla@gmail.com` or UID present in `/admins/{uid}`) may create, update, or delete posts or modify `/settings/site`.
3. **Immutable Ownership & Creation Time**: `authorId` and `createdAt` on `/posts/{postId}` cannot be altered after creation. `createdAt` and `updatedAt` MUST match `request.time`.
4. **No Shadow Fields**: Every `create` verifies `keys().hasAll(...)` and `keys().hasOnly(...)`; every `update` validates `isValidEntity(incoming())` and `diff(existing()).affectedKeys().hasOnly(...)`.
5. **No Self-Assigned Admin**: Client SDK writes to `/admins/{uid}` are strictly denied (`allow write: if false`).
6. **Zero Public PII**: Neither `/posts` nor `/settings/site` stores emails, phone numbers, or addresses.
7. **Path Hardening**: Single-document operations validate `isValidId(id)` (`<= 128` chars, `^[a-zA-Z0-9_\-]+$`).

## 2. Adversarial "Dirty Dozen" Payloads

1. Unauthenticated `create` to `/posts/post-1` -> DENIED
2. Authenticated non-admin `create` to `/posts/post-2` -> DENIED
3. Spoofed admin email (`davidaviado.dla@gmail.com`) with `email_verified: false` -> DENIED
4. Unauthenticated `get` on a `draft` post -> DENIED
5. Unauthenticated `list` query on `/posts` without `where('status', '==', 'published')` -> DENIED
6. Admin `create` to `/posts/post-3` with shadow field `{ isVerified: true }` -> DENIED
7. Admin `create` to `/posts/bad id with spaces!` -> DENIED
8. Admin `create` to `/posts/post-4` with spoofed `authorId != request.auth.uid` -> DENIED
9. Admin `create` to `/posts/post-5` with client-forged `createdAt != request.time` -> DENIED
10. Admin `update` to `/posts/post-1` modifying immutable `createdAt` or `authorId` -> DENIED
11. Admin `update` to `/settings/site` with invalid `accentTone: 'neon-pink'` or `blogTitle` > 60 chars -> DENIED
12. Any user `write` to `/admins/{uid}` to self-grant admin role -> DENIED
