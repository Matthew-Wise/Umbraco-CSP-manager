import type { UmbControllerHost } from '@umbraco-cms/backoffice/controller-api';
import { UmbControllerBase } from '@umbraco-cms/backoffice/class-api';
import { UMB_SECTION_SIDEBAR_MENU_SECTION_CONTEXT } from '@umbraco-cms/backoffice/menu';
import { linkEntityExpansionEntries } from '@umbraco-cms/backoffice/utils';
import { CspConstants } from '@/constants';
import { CspTreeRepository } from './tree.repository.js';

/**
 * Expands the sidebar tree down to a policy, as Umbraco does for the content item that is open.
 * A node policy can sit deep below Frontend, so without this one opened from the dashboard, a link
 * or a save would be hidden in a collapsed branch.
 */
export class CspRevealInTreeController extends UmbControllerBase {
	#repository = new CspTreeRepository(this);
	#version = 0;

	constructor(host: UmbControllerHost) {
		super(host);
	}

	async reveal(unique: string): Promise<void> {
		const version = ++this.#version;
		const [{ data: chain }, sidebar] = await Promise.all([
			this.#repository.requestTreeItemAncestors({
				treeItem: { unique, entityType: CspConstants.workspace.entityType },
			}),
			this.getContext(UMB_SECTION_SIDEBAR_MENU_SECTION_CONTEXT).catch(() => undefined),
		]);
		// Another policy was opened meanwhile, or the tree doesn't know this one.
		if (version !== this.#version || !chain?.length || !sidebar) return;

		// Expand every item above the policy; the policy itself only needs to be visible.
		const expandable = linkEntityExpansionEntries(chain.map(({ entityType, unique }) => ({ entityType, unique })))
			.filter((entry) => entry.unique !== unique)
			.map((entry) => ({ ...entry, menuItemAlias: CspConstants.tree.menuItemAlias }));
		if (expandable.length > 0) {
			sidebar.expansion.expandItems(expandable);
		}
	}
}
