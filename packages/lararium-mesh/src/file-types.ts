/**
 * file-types — which types TiddlyWiki keeps as text and which as bytes, and the file each lies in.
 *
 * DAM: imports nothing, so the read door and the wiki's packed modules load it where no engine runs.
 * Meme: lar:///ha.ka.ba/lararium/mesh/file-types
 */

/** One entry of TW5's file-type registry: the byte encoding, the extensions, and the `image` flag. */
export interface Tw5FileTypeEntry {
  readonly encoding:   "utf8" | "utf16le" | "base64";
  readonly extensions: readonly string[];
  readonly image?:     true;
}

/**
 * TW5's own file-type registry, transcribed entry for entry from `boot.js` `registerFileType` (the
 * declaration the island's `$tw.config.contentTypeInfo` holds at runtime). The send side holds no
 * `$tw`, so the table stands here, pure; the mesh test `content-handle-blob-law` reads the fork's
 * `boot.js` and pins every entry against it.
 */
export const TW5_FILE_TYPES: Readonly<Record<string, Tw5FileTypeEntry>> = {
  "text/vnd.tiddlywiki":                { encoding: "utf8",    extensions: [".tid"] },
  "application/x-tiddler":              { encoding: "utf8",    extensions: [".tid"] },
  "application/x-tiddlers":             { encoding: "utf8",    extensions: [".multids"] },
  "application/x-tiddler-html-div":     { encoding: "utf8",    extensions: [".tiddler"] },
  "text/vnd.tiddlywiki2-recipe":        { encoding: "utf8",    extensions: [".recipe"] },
  "text/plain":                         { encoding: "utf8",    extensions: [".txt"] },
  "text/css":                           { encoding: "utf8",    extensions: [".css"] },
  "text/html":                          { encoding: "utf8",    extensions: [".html", ".htm"] },
  "application/hta":                    { encoding: "utf16le", extensions: [".hta"] },
  "application/javascript":             { encoding: "utf8",    extensions: [".js"] },
  "application/json":                   { encoding: "utf8",    extensions: [".json"] },
  "application/pdf":                    { encoding: "base64",  extensions: [".pdf"], image: true },
  "application/zip":                    { encoding: "base64",  extensions: [".zip"] },
  "application/x-zip-compressed":       { encoding: "base64",  extensions: [".zip"] },
  "image/jpeg":                         { encoding: "base64",  extensions: [".jpg", ".jpeg"], image: true },
  "image/jpg":                          { encoding: "base64",  extensions: [".jpg", ".jpeg"], image: true },
  "image/png":                          { encoding: "base64",  extensions: [".png"], image: true },
  "image/gif":                          { encoding: "base64",  extensions: [".gif"], image: true },
  "image/webp":                         { encoding: "base64",  extensions: [".webp"], image: true },
  "image/heic":                         { encoding: "base64",  extensions: [".heic"], image: true },
  "image/heif":                         { encoding: "base64",  extensions: [".heif"], image: true },
  "image/avif":                         { encoding: "base64",  extensions: [".avif"], image: true },
  "image/svg+xml":                      { encoding: "utf8",    extensions: [".svg"], image: true },
  "image/vnd.microsoft.icon":           { encoding: "base64",  extensions: [".ico"], image: true },
  "image/x-icon":                       { encoding: "base64",  extensions: [".ico"], image: true },
  "application/wasm":                   { encoding: "base64",  extensions: [".wasm"] },
  "font/woff":                          { encoding: "base64",  extensions: [".woff"] },
  "font/woff2":                         { encoding: "base64",  extensions: [".woff2"] },
  "font/ttf":                           { encoding: "base64",  extensions: [".ttf"] },
  "font/otf":                           { encoding: "base64",  extensions: [".otf"] },
  "audio/ogg":                          { encoding: "base64",  extensions: [".ogg"] },
  "audio/mp4":                          { encoding: "base64",  extensions: [".mp4", ".m4a"] },
  "video/ogg":                          { encoding: "base64",  extensions: [".ogm", ".ogv", ".ogg"] },
  "video/webm":                         { encoding: "base64",  extensions: [".webm"] },
  "video/mp4":                          { encoding: "base64",  extensions: [".mp4"] },
  "audio/mp3":                          { encoding: "base64",  extensions: [".mp3"] },
  "audio/mpeg":                         { encoding: "base64",  extensions: [".mp3", ".m2a", ".mp2", ".mpa", ".mpg", ".mpga"] },
  "text/markdown":                      { encoding: "utf8",    extensions: [".md", ".markdown"] },
  "text/x-markdown":                    { encoding: "utf8",    extensions: [".md", ".markdown"] },
  "application/enex+xml":               { encoding: "utf8",    extensions: [".enex"] },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { encoding: "base64", extensions: [".docx"] },
  "application/msword":                 { encoding: "base64",  extensions: [".doc"] },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": { encoding: "base64", extensions: [".xlsx"] },
  "application/excel":                  { encoding: "base64",  extensions: [".xls"] },
  "application/vnd.ms-excel":           { encoding: "base64",  extensions: [".xls"] },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": { encoding: "base64", extensions: [".pptx"] },
  "application/mspowerpoint":           { encoding: "base64",  extensions: [".ppt"] },
  "text/x-bibtex":                      { encoding: "utf8",    extensions: [".bib"] },
  "application/x-bibtex":               { encoding: "utf8",    extensions: [".bib"] },
  "application/epub+zip":               { encoding: "base64",  extensions: [".epub"] },
  "application/octet-stream":           { encoding: "base64",  extensions: [".octet-stream"] },
};
