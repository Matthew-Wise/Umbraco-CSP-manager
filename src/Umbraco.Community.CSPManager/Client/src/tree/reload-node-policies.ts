import type { UmbActionEventContext } from '@umbraco-cms/backoffice/action';
import { UmbRequestReloadChildrenOfEntityEvent } from '@umbraco-cms/backoffice/entity-action';

type Entity = { unique: string | null; entityType: string };

// Every tree item whose children the tree has loaded. One tree, one list, kept for the session.
const loadedParents = new Map<string, Entity>();

const keyOf = (entity: Entity) => `${entity.entityType}|${entity.unique ?? ''}`;

// Goes up with every change, so the tree never reuses a list of node policies loaded before it.
let generation = 0;

/** The number of node policy changes the tree has been told about. */
export const treeGeneration = (): number => generation;

/** Called by the tree data source each time it loads the children of an item (or the root). */
export function rememberLoadedParent(entity: Entity): void {
	loadedParents.set(keyOf(entity), { unique: entity.unique, entityType: entity.entityType });
}

/**
 * Asks the tree to load the node policies again after one is created, changed or deleted.
 *
 * Node policies sit where their content sits, so one change can move items at any depth: a greyed
 * content node becomes a policy when it gets one, the content between a policy and Frontend
 * disappears with its last policy, the orphaned policies folder comes and goes. Each item that has
 * loaded its children reloads them; an item that is no longer there is dropped by its parent's
 * reload. The root reloads too, so Frontend gets or loses its expand arrow.
 */
export function reloadNodePoliciesInTree(actionEventContext: UmbActionEventContext | undefined): void {
	generation++;
	if (!actionEventContext) return;
	for (const entity of loadedParents.values()) {
		actionEventContext.dispatchEvent(new UmbRequestReloadChildrenOfEntityEvent(entity));
	}
}
