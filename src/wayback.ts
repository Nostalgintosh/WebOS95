import { publicRoots } from "./tlds";

// Deliberately conservative. This checks public DNS names locally, without
// sending intranet addresses to a resolver or requesting host permissions.
export function webAddress(raw:string):string {
  const value=raw.trim();
  if(!value || /[\s\\]/.test(value)) throw Error("Enter a public website address.");
  const url=new URL(/^[a-z][a-z0-9+.-]*:/i.test(value)?value:"https://"+value);
  const host=url.hostname.replace(/\.$/,"");
  const parts=host.split(".");
  if(!/^https?:$/.test(url.protocol) || url.username || url.password || url.port ||
    parts.length<2 || !publicRoots.has(parts.at(-1)) ||
    parts.some(part=>!/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/.test(part)) ||
    /(^|\.)(localhost|intranet|internal|local|localdomain|lan|home|corp|nip\.io|sslip\.io|localtest\.me|lvh\.me|home\.arpa|example\.(org|com|net))($|\.)/.test(host) ||
    /(^|[.-])\d{1,3}([.-]\d{1,3}){3}($|[.-])/.test(host))
    throw Error("Use a public HTTP or HTTPS domain without credentials, IP addresses or custom ports.");
  url.hostname=host;
  return url.href;
}

export function archiveAddress(raw:string){
  const url=new URL(webAddress(raw));
  if(url.search) throw Error("Remove the query string before sharing this address with Wayback.");
  url.hash="";
  return url.href;
}

export function utcStamp(input:string){
  const value=input.length===16?input+":00":input;
  const date=new Date(value+"Z");
  if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(value) || !Number.isFinite(+date) ||
    date.toISOString().slice(0,19)!==value || +date>Date.now() || date.getUTCFullYear()<1990)
    throw Error("Choose a valid past date and time in UTC, from 1990 onward.");
  return value.replace(/\D/g,"");
}
export function isoTime(stamp:string){
  return stamp.replace(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)$/,"$1-$2-$3T$4:$5:$6");
}
export function waybackLink(url:string,stamp:string){
  if(!/^\d{14}$/.test(stamp) || utcStamp(isoTime(stamp))!==stamp) throw Error("Invalid archive date.");
  return "https://web.archive.org/web/"+stamp+"/"+archiveAddress(url);
}
export async function closestCapture(url:string,stamp:string,signal:AbortSignal){
  if(utcStamp(isoTime(stamp))!==stamp) throw Error("Invalid archive date.");
  const params=new URLSearchParams({url:archiveAddress(url),timestamp:stamp});
  const result=await fetch("https://archive.org/wayback/available?"+params,{
    credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",signal
  });
  if(!result.ok) throw Error("Archive service returned HTTP "+result.status);
  const body=await result.json();
  if(body?.error) throw Error(body.error.code==="timeout"?"Lookup timed out":"Archive service error");
  const snapshots=body?.archived_snapshots;
  if(!snapshots || typeof snapshots!=="object" || Array.isArray(snapshots)) throw Error("Unexpected archive reply");
  const capture=snapshots.closest;
  if(!capture || capture.available===false) return null;
  const actual=String(capture.timestamp);
  if(!capture.available || String(capture.status)!=="200" || utcStamp(isoTime(actual))!==actual)
    throw Error("Invalid archive result");
  const replay=new URL(capture.url);
  const prefix="/web/"+actual+"/";
  if(!/^https?:$/.test(replay.protocol) || replay.hostname!=="web.archive.org" || replay.port ||
    replay.username || replay.password || !replay.pathname.startsWith(prefix))
    throw Error("Unexpected replay address");
  // The archive can return a canonical hostname different from the request.
  return {actual,href:waybackLink(replay.pathname.slice(prefix.length)+replay.search,actual)};
}

// Locations checked against the Internet Archive availability API. The
// gallery itself is local. No remote thumbnails or speculative requests.
export const gallery=[
  ["NCSA Mosaic","http://www.ncsa.uiuc.edu/SDG/Software/Mosaic/","19961220005222"],
  ["Netscape","http://www28.netscape.com/","19970101040026"],
  ["Internet Explorer","http://microsoft.com/ie/","19981207070512"],
  ["Mozilla","http://www.mozilla.org/","20000125153750"]
] as const;
