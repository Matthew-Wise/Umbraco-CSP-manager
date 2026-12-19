import { UmbDefaultTreeItemContext, type UmbTreeItemModel, type UmbTreeRootModel } from '@umbraco-cms/backoffice/tree';

/**
 * The tree item of an entry that has no workspace of its own: a greyed content node on the way to a
 * node policy, and the orphaned policies folder. Without a path the item renders its label as a
 * button instead of a link, so clicking it doesn't open an empty workspace; it still expands, and
 * its actions (Add node policy on a content node) still work.
 */
export class CspNoLinkTreeItemContext extends UmbDefaultTreeItemContext<UmbTreeItemModel, UmbTreeRootModel> {
	override constructPath(): string {
		return '';
	}
}

export { CspNoLinkTreeItemContext as api };
