// Invite links: "#/r/ABCD" or, when we know who's asking, "#/r/ABCD?from=Sam&look=dc:..."
// so the person opening it sees who invited them before they've joined. The part
// after # never leaves the phone, so names don't end up in server logs.
export function inviteLink(base, code, me = null) {
  const q = new URLSearchParams();
  if (me?.name) q.set('from', me.name);
  if (me?.name && me?.avatar) q.set('look', me.avatar);
  const s = q.toString();
  return `${base}#/r/${code}${s ? '?' + s : ''}`;
}

/** -> { code, inviter: { name, avatar } | null } or null when it isn't a space link. */
export function parseHash(hash) {
  const m = /^#\/r\/([A-Z0-9]+)(?:\?(.*))?$/i.exec(hash || '');
  if (!m) return null;
  const q = new URLSearchParams(m[2] || '');
  const name = (q.get('from') || '').trim().slice(0, 24);
  const look = q.get('look') || '';
  return { code: m[1].toUpperCase(), inviter: name ? { name, avatar: look && look.length <= 24 ? look : null } : null };
}
