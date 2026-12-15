/** Select only unclaimed wake asks for the default or explicitly named herm lanai.
 * This pure boundary launches nothing; the keeper and door still need wiring. */
export function porchAskOf(fields) {
  if (typeof fields?.title !== 'string' || !fields.title || fields.breath !== 'ask' || fields.om) return null;
  const tags = [...String(fields.tags ?? '').matchAll(/\[\[([^\]]*)\]\]|(\S+)/g)].map(m => m[1] ?? m[2]);
  if (!tags.includes('wake') || (fields.place && fields.place !== 'herm-lanai')) return null;
  return {title:fields.title, asked:fields.asked || '', ask:{
    place:fields.place || 'herm-lanai', realm:'herm', cap:fields.cap || null,
    prompt:fields.prompt || null, model:fields.model || null,
    doorsOnly:fields['doors-only'] === 'true', breath:fields.title,
  }};
}
