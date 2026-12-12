/* Visitor posts stay on Bluesky. A reply from Jian containing #signed features
   that exact version of the parent post. Delete the reply to remove a note. */
(() => {
  "use strict";
  const get = id => document.getElementById("gb-" + id);
  const note = get("note");
  const copy = get("copy");
  const compose = get("compose");
  const manual = get("manual");
  const copyState = get("copy-state");
  const signature = get("signature").textContent.trim();
  const draft = () => note.value.trim() + "\n\n" + signature;

  function updateDraft() {
    get("count").textContent = note.value.length + " / " + note.maxLength;
    copy.disabled = compose.disabled = !note.value.trim();
    copyState.textContent = "";
    manual.value = "";
    manual.hidden = true;
  }
  note.addEventListener("input", updateDraft);
  updateDraft();
  get("editor").hidden = false;
  compose.addEventListener("click", () => {
    if (!note.value.trim()) return;
    // The draft is never an href, form submission or an analytics parameter.
    const url = new URL("https://bsky.app/intent/compose");
    url.searchParams.set("text", draft());
    window.open(url.href, "_blank", "noopener,noreferrer");
  });
  copy.addEventListener("click", async () => {
    if (!note.value.trim()) return;
    const text = draft();
    try {
      await navigator.clipboard.writeText(text);
      if (text === draft()) copyState.textContent = "Copied. Paste your note into a new Bluesky post.";
    } catch {
      if (text !== draft()) return;
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
      copyState.textContent = "Copy the selected text and paste it into Bluesky.";
    }
  });

  const owner = "did:plc:vccm47t7uma2b2xsjvnoo5wa";
  const api = "https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed";
  const signed = /(?:^|\s)#signed(?=$|[\s.,!?])/i;
  const optedIn = /(?:^|\s)#JianGuestbook(?=$|[\s.,!?])/i;
  const seen = new Set();
  const list = get("list");
  const state = get("state");
  const more = get("more");
  const dateFormat = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric"
  });

  function featured(item) {
    const approval = item?.post;
    const parent = item?.reply?.parent;
    const ref = approval?.record?.reply?.parent;
    if (item?.reason || approval?.author?.did !== owner ||
        !signed.test(approval.record?.text || "") ||
        !parent?.record || !ref?.cid || ref.cid !== parent.cid ||
        !ref.uri || ref.uri !== parent.uri || seen.has(parent.uri)) return;
    const author = parent.author;
    const source = parent.record.text;
    if (!author?.handle || author.did === owner || typeof source !== "string" ||
        !optedIn.test(source) || author.labels?.length || parent.labels?.length ||
        parent.record.labels?.values?.length) return;

    // Never embed visitor media, HTML, external links or arbitrary profile URLs.
    const uri = /^at:\/\/(did:(?:plc|web):[a-zA-Z0-9.:%_-]+)\/app\.bsky\.feed\.post\/([a-zA-Z0-9._~-]+)$/.exec(parent.uri);
    if (!uri || uri[1] !== author.did || uri[2] === "." || uri[2] === "..") return;
    const message = source.replace(optedIn, " ").replace(/(^|\s)@jiansketch\.com(?=$|\s)/i, " ")
      .replace(/[\u202a-\u202e\u2066-\u2069]/g, "").trim();
    const date = new Date(parent.record.createdAt);
    if (!message || !Number.isFinite(date.getTime())) return;
    seen.add(parent.uri);
    const card = document.createElement("article");
    const byline = document.createElement("div");
    byline.className = "gb-byline";
    const link = document.createElement("a");
    link.href = "https://bsky.app/profile/" + uri[1] + "/post/" + uri[2];
    link.textContent = "@" + author.handle + " ↗";
    link.target = "_blank";
    link.rel = "noreferrer";
    const when = document.createElement("time");
    when.dateTime = date.toISOString();
    when.textContent = dateFormat.format(date);
    const body = document.createElement("p");
    body.dir = "auto";
    body.textContent = message;
    byline.append(link, when);
    card.append(byline, body);
    list.append(card);
  }

  let cursor = "";
  let busy = false;
  async function load() {
    if (busy) return;
    busy = true;
    more.disabled = true;
    state.textContent = "Checking for signed notes…";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const url = new URL(api);
      url.searchParams.set("actor", "jiansketch.com");
      url.searchParams.set("filter", "posts_with_replies");
      url.searchParams.set("limit", "100");
      if (cursor) url.searchParams.set("cursor", cursor);
      const response = await fetch(url, {
        credentials: "omit", referrerPolicy: "no-referrer", signal: controller.signal
      });
      if (!response.ok) throw new Error("No feed");
      const data = await response.json();
      if (!Array.isArray(data.feed)) throw new Error("Invalid feed");
      data.feed.forEach(featured);
      const old = cursor;
      cursor = data.cursor || "";
      more.hidden = !cursor || cursor === old;
      more.textContent = "LOOK FURTHER BACK ↓";
      state.textContent = seen.size ? "" : "No featured notes in these posts yet. Leave a note above or browse the hashtag.";
    } catch {
      state.textContent = "Couldn’t load notes from Bluesky. You can still write yours or browse the hashtag.";
      more.textContent = "TRY AGAIN";
      more.hidden = false;
    } finally {
      clearTimeout(timeout);
      more.disabled = false;
      busy = false;
    }
  }
  more.addEventListener("click", load);
  load();
})();
