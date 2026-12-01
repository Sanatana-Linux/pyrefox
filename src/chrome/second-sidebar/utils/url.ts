import { NetUtilWrapper } from "../wrappers/services";

export function clearUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export function extractHostname(url: string): string {
  const uri = NetUtilWrapper.newURI(url);
  return ["http", "https"].includes(uri.scheme) ? uri.host : url;
}
