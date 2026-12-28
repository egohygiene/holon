// One already-approved public snapshot. The caller owns revision, eligibility,
// correspondence with rendered routes and the publication clock.
const feedPath = /^(?:[a-z0-9]+(?:-[a-z0-9]+)*\/)*$/;

function feedFields(record, names) {
  if (!record || typeof record !== "object" || Array.isArray(record) ||
      Object.keys(record).length !== names.length ||
      !names.every((name) => Object.hasOwn(record, name))) {
    throw new Error("Unexpected feed fields");
  }
}

function feedText(value) {
  if (typeof value !== "string" || !value || value.trim() !== value ||
      /[<>\p{Cc}\p{Cs}\u2028\u2029\ufffe\uffff]|\{\{|\{%|&(?:#\d+|#x[\da-f]+|lt|gt);/iu.test(value)) {
    throw new Error("Expected plain single-line feed text");
  }
}

function feedXml(text) {
  return text.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&apos;");
}

function feedEntries(entries, base) {
  if (!Array.isArray(entries) || !entries.length) throw new Error("Expected public feed entries");
  const paths = new Set();
  const result = [];
  for (const record of entries) {
    feedFields(record, ["path", "title", "summary", "updated", "author"]);
    const { path, title, summary, updated, author } = record;
    if (typeof path !== "string" || !feedPath.test(path) || paths.has(path)) {
      throw new Error("Invalid or duplicate feed path");
    }
    paths.add(path);
    for (const value of [title, summary, author]) feedText(value);
    if (/@|:\/\//.test(author)) throw new Error("Expected a public author display name");
    if (typeof updated !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(updated) ||
        updated < "1900" || !Number.isFinite(Date.parse(updated)) ||
        new Date(updated).toISOString() !== updated.replace("Z", ".000Z")) {
      throw new Error("Expected a UTC feed update time at second precision");
    }
    result.push({ url: base + path, title, summary, updated, author });
  }
  return result.sort((a, b) => {
    if (a.updated !== b.updated) return a.updated > b.updated ? -1 : 1;
    return a.url < b.url ? -1 : a.url > b.url ? 1 : 0;
  });
}

export function feeds(snapshot) {
  feedFields(snapshot, ["base", "title", "description", "entries"]);
  const { base, title, description } = snapshot;
  if (typeof base !== "string" ||
      !/^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}\//.test(base) ||
      !feedPath.test(base.slice(base.indexOf("/", 8) + 1))) {
    throw new Error("Expected a canonical HTTPS feed base ending in /");
  }
  feedText(title);
  feedText(description);
  const rows = feedEntries(snapshot.entries, base);
  const latest = rows[0].updated;
  const types = {
    "feed.xml": "application/rss+xml",
    "atom.xml": "application/atom+xml",
    "feed.json": "application/feed+json",
  };

  // RSS author requires an email. Use Dublin Core for public names and dates,
  // preserving modification times without inferring publication dates.
  const rss = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    "    <title>" + feedXml(title) + "</title>",
    "    <link>" + base + "</link>",
    "    <description>" + feedXml(description) + "</description>",
    '    <atom:link rel="self" href="' + base + 'feed.xml" type="' + types["feed.xml"] + '"/>',
    "    <lastBuildDate>" + new Date(latest).toUTCString() + "</lastBuildDate>",
  ];
  const atom = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    "  <id>" + base + "atom.xml</id>",
    "  <title>" + feedXml(title) + "</title>",
    "  <subtitle>" + feedXml(description) + "</subtitle>",
    "  <updated>" + latest + "</updated>",
    '  <link rel="self" href="' + base + 'atom.xml" type="' + types["atom.xml"] + '"/>',
    '  <link rel="alternate" href="' + base + '"/>',
  ];
  const json = {
    version: "https://jsonfeed.org/version/1.1",
    title,
    description,
    home_page_url: base,
    feed_url: base + "feed.json",
    items: [],
  };
  for (const { url, title, summary, updated, author } of rows) {
    rss.push(
      "    <item>",
      "      <title>" + feedXml(title) + "</title>",
      "      <link>" + url + "</link>",
      '      <guid isPermaLink="true">' + url + "</guid>",
      "      <description>" + feedXml(summary) + "</description>",
      "      <dc:creator>" + feedXml(author) + "</dc:creator>",
      "      <dc:date>" + updated + "</dc:date>",
      "    </item>",
    );
    atom.push(
      "  <entry>",
      "    <id>" + url + "</id>",
      "    <title>" + feedXml(title) + "</title>",
      '    <link rel="alternate" href="' + url + '"/>',
      "    <updated>" + updated + "</updated>",
      "    <author><name>" + feedXml(author) + "</name></author>",
      "    <summary>" + feedXml(summary) + "</summary>",
      "  </entry>",
    );
    json.items.push({ id: url, url, title, content_text: summary, date_modified: updated, authors: [{ name: author }] });
  }
  return {
    files: {
      "feed.xml": [...rss, "  </channel>", "</rss>", ""].join("\n"),
      "atom.xml": [...atom, "</feed>", ""].join("\n"),
      "feed.json": JSON.stringify(json, null, 2) + "\n",
    },
    types,
  };
}
