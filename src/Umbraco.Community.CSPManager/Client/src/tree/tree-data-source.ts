import { CspConstants, isGlobalPolicyId } from '@/constants';
import type { UmbTreeItemModel, UmbTreeRootItemsRequestArgs, UmbTreeChildrenOfRequestArgs, UmbTreeAncestorsOfRequestArgs } from '@umbraco-cms/backoffice/tree';
import type { UmbControllerHost } from '@umbraco-cms/backoffice/controller-api';
import { UmbLocalizationController } from '@umbraco-cms/backoffice/localization-api';
import { UmbCspDefinitionRepository } from '@/repository/csp-definition.repository.js';
import { CspPolicyInheritance, CspPolicyScope, type CspApiNodePolicy } from '@/api';
import { nodePolicyLabel } from '@/node-policy-label';
import { buildNodePolicyTree, entryAncestors, type CspNodePolicyTree, type CspTreeContentEntry } from './node-policy-tree.js';
import { rememberLoadedParent, treeGeneration } from './reload-node-policies.js';

export interface CspTreeItemModel extends UmbTreeItemModel {
	icon: string;
	/** Faded in the tree: content without a policy of its own, or a policy that is switched off. */
	muted?: boolean;
}

type Parent = { unique: string | null; entityType: string };

const rootParent: Parent = { unique: null, entityType: CspConstants.entityTypes.cspPolicyRoot };

const frontendParent: Parent = {
	unique: CspConstants.policyTypes.frontend.value,
	entityType: CspConstants.workspace.entityType,
};

const orphansParent: Parent = {
	unique: CspConstants.nodePolicy.orphanedPoliciesUnique,
	entityType: CspConstants.entityTypes.cspOrphanedPolicies,
};

// Expanding or reloading the tree asks for the children of several items at once; they share one
// request for the node policies until the next change.
let shared: { generation: number; at: number; request: ReturnType<UmbCspDefinitionRepository['getNodePolicies']> } | undefined;
const SHARE_FOR_MS = 2000;

const page = (items: CspTreeItemModel[]) => ({
	data: { items, total: items.length, totalBefore: 0, totalAfter: 0 },
});

/**
 * The CSP Manager tree. Back Office and Frontend at the root; under Frontend the node policies,
 * each where its content sits in the Content tree. Content nodes without a policy of their own
 * appear (greyed) only on the way to one, so the tree stays short on a big site, and policies that
 * apply to nothing are gathered in one folder at the end.
 *
 * A content node with a policy for all cultures is that policy's item; its culture policies come
 * first among its children, then the content below it. A node with only culture policies is a
 * greyed content item holding them.
 *
 * Content items have their document type's icon, as in the Content tree. What kind of policy an
 * item is (complete or inherit and add, switched off, this content only) is a flag, shown as a sign
 * on the icon. Items without effect are faded (`muted`).
 */
export class CspTreeDataSource {
	#repository: UmbCspDefinitionRepository;
	#localize: UmbLocalizationController;

	constructor(host: UmbControllerHost) {
		this.#repository = new UmbCspDefinitionRepository(host);
		this.#localize = new UmbLocalizationController(host);
	}

	async #getTree() {
		const now = Date.now();
		if (!shared || shared.generation !== treeGeneration() || now - shared.at > SHARE_FOR_MS) {
			shared = { generation: treeGeneration(), at: now, request: this.#repository.getNodePolicies() };
		}
		const { data, error } = await shared.request;
		if (!data) {
			shared = undefined;
			return { data: undefined, error };
		}
		return { data: buildNodePolicyTree(data), error: undefined };
	}

	async getRootItems(_args: UmbTreeRootItemsRequestArgs) {
		rememberLoadedParent(rootParent);
		const { data: tree } = await this.#getTree();
		const hasNodePolicies = !!tree && (tree.roots.length > 0 || tree.orphans.length > 0);

		return page([
			{
				unique: CspConstants.policyTypes.backoffice.value,
				entityType: CspConstants.workspace.entityType,
				name: CspConstants.policyTypes.backoffice.label,
				hasChildren: false,
				icon: CspConstants.policyTypes.backoffice.icon,
				isFolder: false,
				parent: rootParent,
			},
			this.#frontendItem(hasNodePolicies),
		]);
	}

	async getChildrenOf(args: UmbTreeChildrenOfRequestArgs) {
		const parent: Parent = { unique: args.parent.unique, entityType: args.parent.entityType };
		rememberLoadedParent(parent);

		// The two global policies and a culture policy never have children: no request needed.
		if (parent.entityType === CspConstants.workspace.entityType && parent.unique === CspConstants.policyTypes.backoffice.value) {
			return page([]);
		}

		const { data: tree, error } = await this.#getTree();
		if (!tree) {
			return { error };
		}

		if (parent.entityType === CspConstants.entityTypes.cspOrphanedPolicies) {
			return page(tree.orphans.map((policy) => this.#orphanItem(policy)));
		}

		if (parent.entityType === CspConstants.workspace.entityType && parent.unique === CspConstants.policyTypes.frontend.value) {
			const items = tree.roots.map((entry) => this.#entryItem(entry, frontendParent));
			if (tree.orphans.length > 0) {
				items.push(this.#orphansFolderItem());
			}
			return page(items);
		}

		const entry = this.#findEntry(tree, parent);
		return page(entry ? this.#entryChildren(entry) : []);
	}

	async getAncestorsOf(args: UmbTreeAncestorsOfRequestArgs) {
		// Ancestors and the item itself, top first, as Umbraco's own trees return them.
		const { unique, entityType } = args.treeItem;
		if (!unique) {
			return { data: [] };
		}

		if (entityType === CspConstants.workspace.entityType && isGlobalPolicyId(unique)) {
			return { data: unique === CspConstants.policyTypes.frontend.value ? [this.#frontendItem(true)] : [] };
		}

		const { data: tree, error } = await this.#getTree();
		if (!tree) {
			return { error };
		}

		if (entityType === CspConstants.entityTypes.cspOrphanedPolicies) {
			return { data: [this.#frontendItem(true), this.#orphansFolderItem()] };
		}

		const orphan = tree.orphans.find((policy) => policy.id === unique);
		if (entityType === CspConstants.workspace.entityType && orphan) {
			return { data: [this.#frontendItem(true), this.#orphansFolderItem(), this.#orphanItem(orphan)] };
		}

		const placed = entityType === CspConstants.workspace.entityType ? tree.byPolicyId.get(unique) : undefined;
		const entry = placed?.entry ?? (entityType === CspConstants.entityTypes.cspContentNode ? tree.byContentKey.get(unique) : undefined);
		if (!entry) {
			return { data: [] };
		}

		const chain = [...entryAncestors(entry), entry];
		const items: CspTreeItemModel[] = [this.#frontendItem(true)];
		chain.forEach((e) => items.push(this.#entryItem(e, e.parent ? this.#entryIdentity(e.parent) : frontendParent)));
		if (placed?.policy.culture) {
			items.push(this.#culturePolicyItem(placed.policy, entry));
		}

		return { data: items };
	}

	/** The content entry a parent stands for: a policy for all cultures, or a content node without one. */
	#findEntry(tree: CspNodePolicyTree, parent: Parent): CspTreeContentEntry | undefined {
		if (!parent.unique) return undefined;
		if (parent.entityType === CspConstants.entityTypes.cspContentNode) {
			return tree.byContentKey.get(parent.unique);
		}
		if (parent.entityType === CspConstants.workspace.entityType) {
			const placed = tree.byPolicyId.get(parent.unique);
			// A culture policy has no children; only the policy for all cultures stands for its content.
			return placed && !placed.policy.culture ? placed.entry : undefined;
		}
		return undefined;
	}

	#entryIdentity(entry: CspTreeContentEntry): Parent {
		return entry.policy
			? { unique: entry.policy.id, entityType: CspConstants.workspace.entityType }
			: { unique: entry.contentKey, entityType: CspConstants.entityTypes.cspContentNode };
	}

	#entryChildren(entry: CspTreeContentEntry): CspTreeItemModel[] {
		return [
			...entry.culturePolicies.map((policy) => this.#culturePolicyItem(policy, entry)),
			...entry.children.map((child) => this.#entryItem(child, this.#entryIdentity(entry))),
		];
	}

	#frontendItem(hasChildren: boolean): CspTreeItemModel {
		return {
			unique: CspConstants.policyTypes.frontend.value,
			entityType: CspConstants.workspace.entityType,
			name: CspConstants.policyTypes.frontend.label,
			hasChildren,
			icon: CspConstants.policyTypes.frontend.icon,
			isFolder: false,
			parent: rootParent,
		};
	}

	#entryItem(entry: CspTreeContentEntry, parent: Parent): CspTreeItemModel {
		const hasChildren = entry.culturePolicies.length > 0 || entry.children.length > 0;

		// The content's own icon, as in the Content tree (its colour too).
		const icon = entry.icon || CspConstants.icons.contentNode;

		if (entry.policy) {
			return {
				unique: entry.policy.id,
				entityType: CspConstants.workspace.entityType,
				// The name is rendered by the tree item as text; never as HTML.
				name: entry.name || nodePolicyLabel(this.#localize, entry.policy),
				hasChildren,
				icon,
				isFolder: false,
				parent,
				flags: this.#policyFlags(entry.policy),
				muted: !entry.policy.enabled,
			};
		}

		// No policy for all cultures here: faded, as it is only on the way to one.
		return {
			unique: entry.contentKey,
			entityType: CspConstants.entityTypes.cspContentNode,
			name: entry.name,
			hasChildren,
			icon,
			isFolder: false,
			parent,
			muted: true,
		};
	}

	#culturePolicyItem(policy: CspApiNodePolicy, entry: CspTreeContentEntry): CspTreeItemModel {
		return {
			unique: policy.id,
			entityType: CspConstants.workspace.entityType,
			name: this.#localize.term('cspManagerNodePolicy_treeCulture', policy.culture ?? ''),
			hasChildren: false,
			icon: CspConstants.icons.culturePolicy,
			isFolder: false,
			parent: this.#entryIdentity(entry),
			flags: this.#policyFlags(policy),
			muted: !policy.enabled,
		};
	}

	#orphansFolderItem(): CspTreeItemModel {
		return {
			unique: CspConstants.nodePolicy.orphanedPoliciesUnique,
			entityType: CspConstants.entityTypes.cspOrphanedPolicies,
			name: this.#localize.term('cspManagerNodePolicy_treeOrphanedFolder'),
			hasChildren: true,
			icon: CspConstants.icons.orphanedPoliciesFolder,
			isFolder: true,
			parent: frontendParent,
		};
	}

	#orphanItem(policy: CspApiNodePolicy): CspTreeItemModel {
		// An orphan is labelled with its content and culture, as it has no place in the content tree.
		// The folder already says it is not in use.
		return {
			unique: policy.id,
			entityType: CspConstants.workspace.entityType,
			name: nodePolicyLabel(this.#localize, policy),
			hasChildren: false,
			icon: CspConstants.icons.orphanedNodePolicy,
			isFolder: false,
			parent: orphansParent,
		};
	}

	// What kind of policy it is, as signs on its icon. A switched-off policy is kept, but its content
	// gets the policy it inherits (or no header).
	#policyFlags(policy: CspApiNodePolicy): Array<{ alias: string }> {
		const flags: Array<{ alias: string }> = [
			{ alias: policy.inheritance === CspPolicyInheritance.EXTEND ? CspConstants.flags.extend : CspConstants.flags.complete },
		];
		if (!policy.enabled) flags.push({ alias: CspConstants.flags.inactive });
		if (policy.appliesTo === CspPolicyScope.NODE_ONLY) flags.push({ alias: CspConstants.flags.nodeOnly });
		return flags;
	}
}
