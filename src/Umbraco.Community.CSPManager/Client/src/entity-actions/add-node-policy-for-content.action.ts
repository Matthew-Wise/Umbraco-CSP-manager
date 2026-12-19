import { UmbEntityActionBase } from '@umbraco-cms/backoffice/entity-action';
import { openAddNodePolicy } from '../modals/open-add-node-policy.js';

/**
 * "Add Node Policy" on a greyed content node in the tree: the same flow as on Frontend, with that
 * content node already chosen. The tree item's unique is the content key.
 */
export class UmbAddNodePolicyForContentEntityAction extends UmbEntityActionBase<never> {
	override async execute() {
		await openAddNodePolicy(this, this.args.unique ?? undefined);
	}
}

export { UmbAddNodePolicyForContentEntityAction as api };
