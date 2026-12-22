// only web links become clickable; anything else in the profile prints as text
function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

export { displayUrl, isWebUrl };
