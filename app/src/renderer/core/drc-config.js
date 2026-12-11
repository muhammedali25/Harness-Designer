/* Project-owned DRC evidence. Electrical settings are optional in older files. */
(function (root) {
  'use strict';

  const PROFILES = ['design', 'production', 'test'];
  const SCOPES = ['unspecified', 'single', 'multiple'];
  const endpointCollections = { connector: 'connectors', terminal: 'terminals', node: 'nodes', component: 'components' };
  const evidenceCollections = ['connectors', 'terminals', 'nodes', 'components', 'wires', 'cables', 'segments', 'wireGroups'];

  function object(value) {
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  }

  function settings(state) {
    return object(state && state.electricalSettings);
  }

  function requirements(state) {
    return object(settings(state).drc);
  }

  function profile(state, requested) {
    const configured = requested || settings(state).drcProfile;
    return PROFILES.includes(configured) ? configured : 'design';
  }

  function setSetting(state, key, value) {
    state.electricalSettings = Object.assign({}, settings(state), { [key]: value });
  }

  function setRequirement(state, key, value) {
    setSetting(state, 'drc', Object.assign({ schemaVersion: 1 }, requirements(state), { [key]: value }));
  }

  function endpointKey(ref) {
    return ref ? JSON.stringify([ref.kind, ref.refId, ref.pinId ?? null]) : '';
  }

  function endpoints(state) {
    const list = [];
    for (const [kind, collection] of Object.entries(endpointCollections)) {
      for (const entry of Array.isArray(state?.[collection]) ? state[collection] : []) {
        if (entry?.id == null) continue;
        const base = entry.refDes || entry.name || String(entry.id);
        if (kind === 'connector' || kind === 'component') {
          for (const pin of Array.isArray(entry.pins) ? entry.pins : []) {
            if (pin?.id != null) list.push({
              ref: { kind, refId: entry.id, pinId: pin.id },
              label: base + ' · ' + (pin.num || pin.id),
              value: pin,
              entity: entry
            });
          }
        } else {
          list.push({ ref: { kind, refId: entry.id }, label: base, value: entry, entity: entry });
        }
      }
    }
    return list;
  }

  function revision(state) {
    const rev = String(state?.meta?.revision ?? '').trim();
    return /^[—-]*$/.test(rev) ? '' : rev;
  }

  function assemblyScope(state, lang) {
    const en = lang === 'en';
    const scope = settings(state).harnessScope;
    const names = new Set();
    for (const collection of evidenceCollections) {
      for (const entity of Array.isArray(state?.[collection]) ? state[collection] : []) {
        const id = typeof entity?.assemblyId === 'string' ? entity.assemblyId.trim() : '';
        if (id) names.add(id);
      }
    }
    const mode = scope === 'single' ? (en ? 'Single harness' : 'Tek demet')
      : scope === 'multiple' ? (en ? 'Multiple harnesses' : 'Birden fazla demet')
        : (en ? 'Assembly scope unspecified' : 'Montaj kapsamı belirtilmedi');
    return [mode, ...Array.from(names).sort()].join(' · ');
  }

  function parseExpected(text, state) {
    if (typeof text !== 'string' || text.length > 4 * 1024 * 1024) throw new Error('Expected netlist / 4 MB');
    const raw = HProjectFile.parseJson(text);
    if (!raw || !Array.isArray(raw.nets) || raw.nets.length > 10000) throw new Error('Expected netlist / nets[]');
    const points = endpoints(state);
    const known = new Set(points.map((point) => endpointKey(point.ref)));
    const byLabel = new Map();
    for (const point of points) {
      const current = byLabel.get(point.label) || [];
      current.push(point.ref);
      byLabel.set(point.label, current);
    }
    const nets = new Set();
    const used = new Set();
    const validated = raw.nets.map((net) => {
      const id = String(net?.id ?? '').trim();
      if (!id || nets.has(id) || !Array.isArray(net.points) || !net.points.length) {
        throw new Error('Net / ' + (id || '∅'));
      }
      nets.add(id);
      const netPoints = net.points.map((input) => {
        const point = typeof input === 'string' && byLabel.get(input)?.length === 1 ? byLabel.get(input)[0] : input;
        const key = endpointKey(point);
        if (!known.has(key) || used.has(key)) throw new Error('Net ' + id + ' / ' + (typeof input === 'string' ? input : key));
        used.add(key);
        return { kind: point.kind, refId: point.refId, ...(point.pinId != null ? { pinId: point.pinId } : {}) };
      });
      return { id, points: netPoints };
    });
    const plan = {
      revision: String(raw.revision ?? ''),
      source: String(raw.source ?? ''),
      projectRevision: revision(state),
      complete: raw.complete === true,
      confirmed: false,
      nets: validated
    };
    if (root.HDrcConnectivity?.validateExpectedNetlist) {
      const validation = HDrcConnectivity.validateExpectedNetlist(plan, state);
      if (!validation.ok) throw new Error(validation.problems.join(' · '));
    }
    return plan;
  }

  function canConfirmExpected(plan, state) {
    if (!revision(state) || !String(plan?.revision || '').trim() || !String(plan?.source || '').trim() || !plan?.nets?.length) return false;
    try {
      parseExpected(JSON.stringify(plan), state);
      return true;
    } catch (error) {
      return false;
    }
  }

  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (value == null || typeof value !== 'object') return value;
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }

  /* The fingerprint tracks authored electrical data and excludes UI, output, and review records. */
  function fingerprint(state, omitDrawingPosition = false) {
    const cfg = { ...settings(state) };
    delete cfg.drcProfile;
    const drc = { ...requirements(state) };
    delete drc.reviews;
    delete drc.schemaVersion;
    cfg.drc = drc;
    const design = {
      drawingNumber: state?.meta?.drawingNumber, revision: revision(state), electricalSettings: cfg,
      entities: Object.fromEntries(evidenceCollections.map(collection => {
        const entities = state?.[collection] || [];
        return [collection, omitDrawingPosition && Array.isArray(entities)
          ? entities.map(entity => {
            if (!entity || typeof entity !== 'object' || Array.isArray(entity)) return entity;
            const { x, y, rotation, waypoints, ...data } = entity;
            return data;
          }) : entities];
      }))
    };
    const serialized = JSON.stringify(canonical(design));
    let a = 0x811c9dc5;
    let b = 0x9e3779b9;
    for (let i = 0; i < serialized.length; i++) {
      const unit = serialized.charCodeAt(i);
      a = Math.imul(a ^ unit, 0x01000193);
      b = Math.imul(b ^ unit, 0x85ebca77);
    }
    return serialized.length + ':' + (a >>> 0).toString(16) + ':' + (b >>> 0).toString(16);
  }

  function findingKey(finding) {
    const location = finding.key || endpointKey(finding.entity) || finding.refDes;
    if (!location) return '';
    const details = finding.msg || finding.evidence;
    return finding.ruleId + ':' + location + (details ? ':' + JSON.stringify(canonical(details)) : '');
  }

  function applyReviewRecords(state, findings) {
    const records = requirements(state).reviews;
    if (!Array.isArray(records) || !records.length) return findings;
    const rev = revision(state);
    const mark = fingerprint(state);
    const byKey = new Map(records.filter((record) => record && typeof record.key === 'string').map((record) => [record.key, record]));
    return findings.map((finding) => {
      const record = finding.severity !== 'error' && byKey.get(findingKey(finding));
      if (!record || !record.reason || !record.reviewer) return finding;
      const current = !!rev && record.revision === rev && record.fingerprint === mark;
      return { ...finding, review: { ...record, current } };
    });
  }

  function recordReview(state, finding, reason, reviewer) {
    const key = findingKey(finding);
    const rev = revision(state);
    const text = String(reason || '').trim();
    const signer = String(reviewer || '').trim();
    if (!rev || !key || !text || !signer || finding.severity === 'error') return false;
    const records = requirements(state).reviews;
    const list = Array.isArray(records) ? records.filter((row) => row?.key !== key) : [];
    list.push({ key, ruleId: finding.ruleId, revision: rev, reason: text, reviewer: signer, fingerprint: fingerprint(state), date: new Date().toISOString() });
    setRequirement(state, 'reviews', list);
    return true;
  }

  function removeReview(state, key) {
    const records = requirements(state).reviews;
    if (Array.isArray(records)) setRequirement(state, 'reviews', records.filter((row) => row?.key !== key));
  }

  root.HDrcConfig = { PROFILES, SCOPES, settings, requirements, profile, setSetting, setRequirement, endpointKey, endpoints, assemblyScope,
    revision, parseExpected, canConfirmExpected, findingKey, applyReviewRecords, recordReview, removeReview,
    designFingerprint: state => fingerprint(state, true) };
})(window);
