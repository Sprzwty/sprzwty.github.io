/**
 * Earlier addresses of articles: old → current. The build writes a page for each that leads on.
 * Add a line here whenever you change the `slug` of a published article in posts.ts by hand.
 */
export const movedArticles = {
  "2022-10-21-贰拾肆岁生日": "贰拾肆岁生日",
  "2023-07-26-一些些小想法": "一些些小想法",
};

/**
 * An article keeps the address it was first published under, also when its title changes: links,
 * search results and its comments depend on it. Only new articles get one made from their title.
 * `published` is the list written by the last sync.
 */
export function keepAddresses(posts, published) {
  const known = new Map(published.map(({ id, slug }) => [id, slug]));
  const taken = new Set(posts.map(({ id }) => known.get(id)));
  return posts.map((post) => {
    if (known.has(post.id)) return { ...post, slug: known.get(post.id) };
    let slug = post.slug;
    for (let n = 2; taken.has(slug); n++) slug = `${post.slug}-${n}`;
    taken.add(slug);
    return { ...post, slug };
  });
}
