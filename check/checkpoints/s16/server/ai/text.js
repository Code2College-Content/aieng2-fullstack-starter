// The text a post is indexed by: its title and its body. Every vector of a post is made from this.
export function postText(post) {
  return String(post.title) + ". " + String(post.body);
}
