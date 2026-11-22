import type { UmbActionEventContext } from '@umbraco-cms/backoffice/action';
import { UmbRequestReloadChildrenOfEntityEvent, UmbRequestReloadStructureForEntityEvent } from '@umbraco-cms/backoffice/entity-action';
import { CspConstants } from '@/constants';

/**
 * Asks the tree to load the node policies again. They are the children of Frontend, so that is the
 * item to reload after one is created, changed or deleted.
 */
export function reloadNodePoliciesInTree(actionEventContext: UmbActionEventContext | undefined): void {
	const frontend = {
		entityType: CspConstants.workspace.entityType,
		unique: CspConstants.policyTypes.frontend.value,
	};
	// Structure too, so Frontend gets or loses its expand arrow with its first or last node policy.
	actionEventContext?.dispatchEvent(new UmbRequestReloadStructureForEntityEvent(frontend));
	actionEventContext?.dispatchEvent(new UmbRequestReloadChildrenOfEntityEvent(frontend));
}
