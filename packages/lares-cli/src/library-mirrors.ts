/** The reading copies' birth vectors. The CID shelf remains separate from these Git workspaces. */
export interface ReadingMirror { readonly name: string; readonly url: string; readonly branch: string; readonly pin: string }
export const READING_MIRRORS: readonly ReadingMirror[] = [
  { name: "automerge-repo", url: "git@github.com:amorphous-dreams/automerge-repo.git", branch: "subductionjs", pin: "0684b996a3400e3218771531631855085ceb3fe6" },
  { name: "keyhive", url: "git@github.com:amorphous-dreams/keyhive.git", branch: "main", pin: "b7968be799705492428c94226ca28042c733a9e0" },
  { name: "subduction", url: "git@github.com:amorphous-dreams/subduction.git", branch: "main", pin: "f0af1aab5f2fd44e5b224c22fc8b62660d50bc01" },
  { name: "onomancy", url: "git@github.com:amorphous-dreams/onomancy.git", branch: "main", pin: "e29ca5dffb119e29a52d2afda42b84d2ed4a4a3a" },
  { name: "kowloon", url: "git@github.com:amorphous-dreams/kowloon.git", branch: "main", pin: "b2c6e7aa1aa08ea2e1219741b5f6145b88f007c1" },
  { name: "kowloon-frontend", url: "git@github.com:amorphous-dreams/kowloon-frontend.git", branch: "main", pin: "477644297a60f53c7d6f643a066f71c8a79bc999" },
  { name: "kowloon-client", url: "git@github.com:amorphous-dreams/kowloon-client.git", branch: "main", pin: "3361c4fae17ff3432125a1b951679811672d2bf9" },
  { name: "folkjs", url: "git@github.com:amorphous-dreams/folkjs.git", branch: "main", pin: "5e380e8d62e6c3e00d4c243812c26307df5852e8" },
];
