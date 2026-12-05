import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteBlogAction, saveBlogAction } from "@/server/admin-actions";

export function BlogFields({
  post,
}: {
  post?: { id: string; title: string; slug: string; excerpt: string; content: string; published: boolean };
}) {
  return (
    <div>
      <StatefulForm action={saveBlogAction} className="card grid gap-3">
        {post ? <input type="hidden" name="id" value={post.id} /> : null}
        <label className="label">Title<input className="input" name="title" defaultValue={post?.title || ""} required /></label>
        <label className="label">Slug<input className="input" name="slug" defaultValue={post?.slug || ""} placeholder="lowercase-with-hyphens" /></label>
        <label className="label">Excerpt<textarea className="textarea" name="excerpt" defaultValue={post?.excerpt || ""} required /></label>
        <label className="label">Body<textarea className="textarea" name="content" defaultValue={post?.content || ""} required /></label>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="published" defaultChecked={post ? post.published : true} />
          Published
        </label>
        <SubmitButton>{post ? "Save post" : "Create post"}</SubmitButton>
      </StatefulForm>
      {post ? (
        <form className="mt-4" action={deleteBlogAction}>
          <input type="hidden" name="id" value={post.id} />
          <ConfirmSubmit label="Delete post" message="Delete this journal post?" />
        </form>
      ) : null}
    </div>
  );
}
