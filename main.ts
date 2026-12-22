// Entry program for the 2026-12-22 make.fun Boost round.
// It validates the quote-post list and mirrors it to the output folder.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

type PostList = {
  posts: string[];
};

const repoDir = resolve(process.env.MAKEFUN_BOT_DIR ?? ".");
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? join(repoDir, "out"));
const postPattern = /^https:\/\/(?:www\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status\/([0-9]+)\/?$/;

function parsePostList(raw: string): string[] {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== "object" || value === null || !("posts" in value)) {
    throw new Error("POSTS.json must be an object with a posts array");
  }
  const posts = (value as { posts: unknown }).posts;
  if (!Array.isArray(posts) || posts.some((post) => typeof post !== "string")) {
    throw new Error("POSTS.json posts must all be strings");
  }
  return posts.map((post) => post.trim());
}

function validatePosts(posts: string[]): void {
  if (posts.length < 1 || posts.length > 4) {
    throw new Error(`POSTS.json must name 1 to 4 posts; found ${posts.length}`);
  }
  const seenIds = new Set<string>();
  let author = "";
  for (const post of posts) {
    const match = postPattern.exec(post);
    if (!match) {
      throw new Error(`Not a canonical X post URL: ${post}`);
    }
    const handle = match[1].toLowerCase();
    const id = match[2];
    if (id.length < 10) {
      throw new Error(`Post id too short: ${id}`);
    }
    if (handle === "makefunai") {
      throw new Error("POSTS.json must name the entrant's posts, not make.fun's");
    }
    if (author === "") author = handle;
    if (handle !== author) {
      throw new Error("All entered posts must come from one X account");
    }
    if (seenIds.has(id)) {
      throw new Error(`Duplicate post id in POSTS.json: ${id}`);
    }
    seenIds.add(id);
  }
}

const posts = parsePostList(await readFile(join(repoDir, "POSTS.json"), "utf8"));
validatePosts(posts);

const payload: PostList = { posts };
const serialized = `${JSON.stringify(payload, null, 2)}\n`;
await mkdir(outputDir, { recursive: true });
await writeFile(join(outputDir, "POSTS.json"), serialized, "utf8");
await writeFile(join(outputDir, "entry_link"), serialized, "utf8");
const enteredIds = posts.map((post) => postPattern.exec(post)?.[2] ?? "unknown");
console.log(`Boost entry ready with ${posts.length} post(s): ${enteredIds.join(", ")}`);
