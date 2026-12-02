import {
  createContainerAt,
  overwriteFile,
  getSolidDatasetWithAcl,
  getResourceAcl,
  hasAccessibleAcl,
  hasFallbackAcl,
  createAcl,
  createAclFromFallbackAcl,
  setPublicResourceAccess,
  setPublicDefaultAccess,
  saveAclFor,
} from '@inrupt/solid-client';

export interface TrackMetadata {
  title: string;
  genre?: string;
  durationSeconds: number;
  description?: string;
  datePublished?: string;
  lyrics?: string;
  isrcCode?: string;
  composer?: string;
  lyricist?: string;
  producer?: string;
}

export interface PodArtistUser {
  webid: string;
  display_name: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60);
}

/**
 * Derive pod root from WebID.
 * https://host.docker.internal/alice/profile/card#me → https://host.docker.internal/alice/
 */
export function getPodRoot(webId: string): string {
  return webId.replace('/profile/card#me', '/');
}

function nonEmpty(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Build JSON-LD MusicRecording metadata using user.display_name as byArtist.name.
 * Optional fields are included only when non-empty.
 */
export function buildMetadata(params: {
  metadataUrl: string;
  audioUrl: string;
  coverUrl?: string;
  meta: TrackMetadata;
  user: PodArtistUser;
}) {
  const { metadataUrl, audioUrl, coverUrl, meta, user } = params;
  const duration = `PT${Math.floor(meta.durationSeconds / 60)}M${meta.durationSeconds % 60}S`;

  const genre = nonEmpty(meta.genre);
  const description = nonEmpty(meta.description);
  const datePublished = nonEmpty(meta.datePublished);
  const lyrics = nonEmpty(meta.lyrics);
  const isrcCode = nonEmpty(meta.isrcCode);
  const composer = nonEmpty(meta.composer);
  const lyricist = nonEmpty(meta.lyricist);
  const producer = nonEmpty(meta.producer);

  return {
    '@context': { '@vocab': 'https://schema.org/' },
    '@type': 'MusicRecording',
    '@id': metadataUrl,
    name: meta.title.trim(),
    byArtist: {
      '@id': user.webid,
      '@type': 'Person',
      name: user.display_name,
    },
    contentUrl: audioUrl,
    duration,
    ...(coverUrl && { image: coverUrl }),
    ...(genre && { genre: [genre] }),
    ...(description && { description }),
    ...(datePublished && { datePublished }),
    ...(lyrics && { lyrics }),
    ...(isrcCode && { isrcCode }),
    ...(composer && { composer }),
    ...(lyricist && { lyricist }),
    ...(producer && { producer }),
  };
}

/**
 * Ensure a container exists. Idempotent.
 */
async function ensureContainer(url: string, fetch: typeof globalThis.fetch): Promise<void> {
  try {
    await createContainerAt(url, { fetch });
  } catch (e: any) {
    // 409 = already exists, ok
    if (!String(e.message || e).includes('409')) throw e;
  }
}

/**
 * Make a resource publicly readable.
 * Tries ACL API first, falls back to direct .acl turtle upload.
 */
async function makePublicRead(resourceUrl: string, fetch: typeof globalThis.fetch): Promise<void> {
  // Approach 1: Inrupt ACL API
  try {
    const withAcl = await getSolidDatasetWithAcl(resourceUrl, { fetch });
    if (!hasAccessibleAcl(withAcl)) {
      throw new Error('Resource ACL is not accessible');
    }

    const resourceAcl = getResourceAcl(withAcl);
    let acl = resourceAcl;
    if (!acl && hasFallbackAcl(withAcl)) {
      acl = createAclFromFallbackAcl(withAcl);
    } else if (!acl) {
      acl = createAcl(withAcl);
    }

    const publicReadAccess = {
      read: true,
      append: false,
      write: false,
      control: false,
    };
    acl = setPublicResourceAccess(acl, publicReadAccess);
    acl = setPublicDefaultAccess(acl, publicReadAccess);
    await saveAclFor(withAcl, acl, { fetch });
    return;
  } catch (err) {
    console.warn('ACL API failed, trying direct .acl upload:', err);
  }

  // Approach 2: Direct turtle upload (fallback)
  const turtle = `@prefix acl: <http://www.w3.org/ns/auth/acl#>.
@prefix foaf: <http://xmlns.com/foaf/0.1/>.

<#public>
    a acl:Authorization;
    acl:agentClass foaf:Agent;
    acl:accessTo <./>;
    acl:default <./>;
    acl:mode acl:Read.
`;

  await overwriteFile(
    `${resourceUrl}.acl`,
    new Blob([turtle], { type: 'text/turtle' }),
    { contentType: 'text/turtle', fetch },
  );
}

/**
 * Upload a track (audio + optional cover + metadata) to Pod, then make it public.
 * Returns the metadata URL to pass to backend /sync.
 */
export async function uploadTrack(
  file: File,
  meta: TrackMetadata,
  user: PodArtistUser,
  fetch: typeof globalThis.fetch,
  coverFile?: File | null,
): Promise<string> {
  const podRoot = getPodRoot(user.webid);
  const slug = slugify(meta.title);
  const containerUrl = `${podRoot}public/music/${slug}/`;

  // 1. Create container
  await ensureContainer(`${podRoot}public/`, fetch).catch(() => {});
  await ensureContainer(`${podRoot}public/music/`, fetch).catch(() => {});
  await ensureContainer(containerUrl, fetch);

  // 2. Upload audio
  const audioUrl = `${containerUrl}audio.mp3`;
  await overwriteFile(audioUrl, file, {
    contentType: 'audio/mpeg',
    fetch,
  });

  // 3. Upload cover art if provided
  let coverUrl: string | undefined;
  if (coverFile) {
    coverUrl = `${containerUrl}cover.jpg`;
    await overwriteFile(coverUrl, coverFile, {
      contentType: coverFile.type || 'image/jpeg',
      fetch,
    });
  }

  // 4. Build and upload metadata JSON-LD
  const metadataUrl = `${containerUrl}metadata.jsonld`;
  const metadata = buildMetadata({
    metadataUrl,
    audioUrl,
    coverUrl,
    meta,
    user,
  });

  await overwriteFile(
    metadataUrl,
    new Blob([JSON.stringify(metadata, null, 2)], { type: 'application/ld+json' }),
    { contentType: 'application/ld+json', fetch },
  );

  // 5. Set ACL public read on the container (cascades to files)
  await makePublicRead(containerUrl, fetch);

  return metadataUrl;
}

/**
 * Read audio duration from file (client-side).
 */
export async function readDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio(URL.createObjectURL(file));
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(audio.src);
      resolve(Math.round(audio.duration) || 0);
    };
    audio.onerror = () => resolve(0);
  });
}
