/** Parse a place's TW5 fields; unknown capabilities stay unknown, not false. */
export function parsePlaceRecord(text) {
  const [header] = text.split(/\r?\n\r?\n/, 1);
  const fields = {};
  for (const line of header.split(/\r?\n/)) {
    const i = line.indexOf(': ');
    if (i < 1) throw new TypeError(`Malformed place field: ${line}`);
    fields[line.slice(0, i)] = line.slice(i + 2);
  }
  for (const key of ['caps', 'grants', 'acts', 'toolchain'])
    fields[key] = fields[key] ? fields[key].split(/\s+/) : [];
  for (const key of ['shell', 'web', 'edit', 'lares-door', 'doors-only']) {
    if (fields[key] === 'yes') fields[key] = true;
    else if (fields[key] === 'no') fields[key] = false;
    else delete fields[key];
  }
  return fields;
}

/** Match declarations only. A custody-class match never grants access or checks projection. */
export function matchPlaces(needs, places) {
  const specs = {
    grant: ['grants', 'list'], act: ['acts', 'list'], cap: ['caps', 'list'],
    doorsOnly: ['doors-only', 'bool'], web: ['web', 'bool'], shell: ['shell', 'bool'],
    edit: ['edit', 'bool'], laresDoor: ['lares-door', 'bool'],
    toolchain: ['toolchain', 'list'], custody: ['custody-class', 'scalar'],
    realm: ['realm', 'scalar'],
  };
  const matches = [], refused = [];
  for (const place of places) {
    const unmet = [];
    for (const [need, value] of Object.entries(needs)) {
      const spec = specs[need];
      let holds = false;
      if (spec && value != null) {
        const [field, kind] = spec, offered = place[field];
        if (kind === 'list') {
          const required = Array.isArray(value) ? value : [value];
          holds = required.length > 0 && Array.isArray(offered) && required.every(v => typeof v === 'string' && offered.includes(v));
        } else if (kind === 'bool') holds = typeof value === 'boolean' && offered === value;
        else holds = typeof value === 'string' && value.length > 0 && offered !== 'unknown' && offered === value;
      }
      if (!holds) unmet.push({need, requested: value, cure: spec
        ? `Choose a place declaring the requested ${need}, or change that need explicitly.`
        : `Teach the matcher and place records the ${need} requirement before placement.`});
    }
    if (unmet.length) refused.push({place, unmet}); else matches.push(place);
  }
  return {matches, refused};
}
