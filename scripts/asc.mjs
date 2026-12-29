// App Store Connect: registers the app's bundle ID if it is missing and reports the state of the app record.
// Run through: npm run asc
import { Buffer } from 'node:buffer';
import { createPrivateKey, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const ASC_KEY_ID = process.env.ASC_KEY_ID;
const ASC_ISSUER_ID = process.env.ASC_ISSUER_ID;
const KEYFILE = process.env.KEYFILE;
const { name, ios } = JSON.parse(readFileSync('app.json', 'utf8')).expo;
const identifier = ios.bundleIdentifier;

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const now = Math.floor(Date.now() / 1000);
const unsigned = `${encode({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' })}.${encode({ iss: ASC_ISSUER_ID, iat: now, exp: now + 600, aud: 'appstoreconnect-v1' })}`;
const key = createPrivateKey(readFileSync(KEYFILE));
const token = `${unsigned}.${sign('sha256', Buffer.from(unsigned), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;

async function api(path, body) {
  const response = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.errors?.map((e) => `${e.status} ${e.title}: ${e.detail}`).join('\n'));
  return json.data;
}

// The widget and the share extension need IDs of their own. App Groups and iCloud can only be switched on here:
// Apple does not let API keys create the group or the container, that takes the developer website once.
const IDS = [
  { id: identifier, title: name, capabilities: ['APP_GROUPS', 'ICLOUD'] },
  { id: `${identifier}.widget`, title: `${name} Widget`, capabilities: ['APP_GROUPS'] },
  { id: `${identifier}.share`, title: `${name} Share`, capabilities: ['APP_GROUPS'] },
];
const SETTINGS = { ICLOUD: [{ key: 'ICLOUD_VERSION', options: [{ key: 'XCODE_6' }] }] };

// The filter matches prefixes too, so compare exactly.
const registered = await api(`bundleIds?filter[identifier]=${identifier}&limit=200`);
for (const { id, title, capabilities } of IDS) {
  const bundle =
    registered.find((item) => item.attributes.identifier === id) ??
    (await api('bundleIds', { data: { type: 'bundleIds', attributes: { identifier: id, name: title, platform: 'IOS' } } }));
  const enabled = (await api(`bundleIds/${bundle.id}/bundleIdCapabilities`)).map((item) => item.attributes.capabilityType);
  for (const capabilityType of capabilities.filter((type) => !enabled.includes(type))) {
    await api('bundleIdCapabilities', {
      data: {
        type: 'bundleIdCapabilities',
        attributes: { capabilityType, settings: SETTINGS[capabilityType] ?? [] },
        relationships: { bundleId: { data: { type: 'bundleIds', id: bundle.id } } },
      },
    });
  }
  console.log(`${id}: registered, team ${bundle.attributes.seedId}, ${capabilities.join(' and ')} on`);
}
const app = (await api(`apps?filter[bundleId]=${identifier}`)).find((item) => item.attributes.bundleId === identifier);
console.log(app ? `App record: ${app.attributes.name} (${app.id})` : 'App record: missing, create it in App Store Connect');
if (app) {
  for (const build of await api(`builds?filter[app]=${app.id}&sort=-uploadedDate&limit=3`)) {
    const { attributes } = await api(`builds/${build.id}/buildBetaDetail`);
    console.log(`Build ${build.attributes.version}: ${build.attributes.processingState}, internal testers: ${attributes.internalBuildState}`);
  }
  for (const group of await api(`betaGroups?filter[app]=${app.id}`)) {
    const testers = await api(`betaGroups/${group.id}/betaTesters?limit=200`);
    console.log(`Group ${group.attributes.name}: ${testers.length} testers, all builds: ${group.attributes.hasAccessToAllBuilds}`);
  }
}
