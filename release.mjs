// Detached project signature over the public synthetic run, applied after redaction.
// This detects changes relative to this release. It does not identify Fly or Box.
export const releasePublicKey="MCowBQYDK2VwAyEAXHzpcUpxOqQ4ZANG0Nop6H6yzDca9OaA7rfpVYlNO88=";
export const releaseSignature="ipDvihVUN9M1KHwPqmMYeEcfx3aVakP4jj6B088NUlVxT89HHC5B22PF17FcY2T2AXG6zEV7ZjBCnDUftGWhCw==";
const fromBase64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export async function matchesRelease(text){
  const key=await globalThis.crypto.subtle.importKey('spki',fromBase64(releasePublicKey),'Ed25519',false,['verify']);
  return globalThis.crypto.subtle.verify('Ed25519',key,fromBase64(releaseSignature),new TextEncoder().encode(text));
}
